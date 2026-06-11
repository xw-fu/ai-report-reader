#!/usr/bin/env node
// Resilient wrapper around `tauri build` to work around flaky macOS DMG bundling.
//
// Tauri's DMG step runs create-dmg's bundle_dmg.sh, which mounts a temporary
// "interstitial" volume and then drives Finder via AppleScript (osascript) to
// lay out the .dmg window. That Finder step is intermittently unreliable
// (automation timing/state -- bundle_dmg.sh itself carries a "Can't get disk
// (-1728)" workaround sleep), and when it fails the script aborts AND leaves the
// interstitial volume mounted at /Volumes/dmg.XXXXXX. Those orphans then
// accumulate in /Volumes and can compound later failures.
//
// Tauri regenerates bundle_dmg.sh on every build (so it can't be patched in
// place) and exposes no option to skip the Finder AppleScript, so we harden the
// pipeline here instead: detach stale DMG volumes before building, and retry the
// bundle when it fails on the flaky DMG step (a real compile error is surfaced
// immediately, not retried).
import { spawn, execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const MAX_ATTEMPTS = 3;
const TAURI = resolve(ROOT, "node_modules/.bin/tauri");

// The DMG volume name create-dmg uses is Tauri's productName.
function productName() {
  try {
    const conf = JSON.parse(
      readFileSync(resolve(ROOT, "src-tauri/tauri.conf.json"), "utf8"),
    );
    return conf.productName || null;
  } catch {
    return null;
  }
}

// Detach create-dmg interstitials (/Volumes/dmg.*) plus any stale product
// volume left mounted by a previous (possibly crashed) build, so they cannot
// confuse Finder or block the next bundle. Best-effort: ignore detach errors.
function detachStaleVolumes(name) {
  let volumes;
  try {
    volumes = readdirSync("/Volumes");
  } catch {
    return;
  }
  const stale = volumes.filter(
    (v) =>
      v.startsWith("dmg.") ||
      (name && (v === name || v.startsWith(`${name} `))),
  );
  for (const v of stale) {
    const mount = `/Volumes/${v}`;
    try {
      execFileSync("hdiutil", ["detach", mount, "-force"], { stdio: "pipe" });
      console.log(`  [tauri-build] detached stale volume: ${mount}`);
    } catch {
      // Not actually a detachable mount (e.g. a real folder named "dmg.*"),
      // or already gone -- nothing to do.
    }
  }
}

// Run `tauri build`, streaming output live while also capturing it so we can
// tell a flaky DMG failure apart from a genuine build error.
function runTauriBuild(extraArgs) {
  return new Promise((done) => {
    const child = spawn(TAURI, ["build", ...extraArgs], {
      cwd: ROOT,
      env: process.env,
    });
    let out = "";
    const tee = (chunk, stream) => {
      const s = chunk.toString();
      out += s;
      stream.write(s);
    };
    child.stdout.on("data", (c) => tee(c, process.stdout));
    child.stderr.on("data", (c) => tee(c, process.stderr));
    child.on("close", (code) => done({ code, out }));
  });
}

function isDmgFailure(out) {
  return /bundle_dmg\.sh|Failed running AppleScript|error running bundle_dmg/i.test(
    out,
  );
}

async function main() {
  const name = productName();
  const extraArgs = process.argv.slice(2);

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    detachStaleVolumes(name);
    if (attempt > 1) {
      console.log(`\n[tauri-build] DMG retry ${attempt}/${MAX_ATTEMPTS}...\n`);
    }

    const { code, out } = await runTauriBuild(extraArgs);
    if (code === 0) {
      detachStaleVolumes(name); // tidy up the successful build's own mount
      process.exit(0);
    }

    if (!isDmgFailure(out)) {
      console.error(
        "\n[tauri-build] build failed (not a DMG-bundling error); not retrying.",
      );
      process.exit(code || 1);
    }
    console.error(
      `\n[tauri-build] DMG bundling failed (attempt ${attempt}/${MAX_ATTEMPTS}).`,
    );
  }

  console.error(
    `\n[tauri-build] DMG bundling still failing after ${MAX_ATTEMPTS} attempts.`,
  );
  process.exit(1);
}

main();
