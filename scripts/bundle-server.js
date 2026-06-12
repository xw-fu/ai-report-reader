#!/usr/bin/env node
// Bundle the Node server into a single self-contained executable using
// esbuild (bundle all deps into one CJS file) + Node's Single Executable
// Applications (SEA) feature (inject the bundle into a copy of the node
// binary). The result is one file with no external node / node_modules
// dependency, which Tauri's `externalBin` copies into the .app as the
// `server-macos-arm64` sidecar.
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile, copyFile, chmod } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import esbuild from "esbuild";

// Map Node's arch to the Rust/Tauri target triple that externalBin expects.
const TRIPLES = {
  arm64: "aarch64-apple-darwin",
  x64: "x86_64-apple-darwin",
};

const arch = process.arch;
const triple = TRIPLES[arch];
if (process.platform !== "darwin" || !triple) {
  console.error(`Unsupported platform/arch: ${process.platform}-${arch} (this bundler targets macOS arm64/x64)`);
  process.exit(1);
}

// Logical sidecar name (must match tauri.conf.json externalBin basename and
// the shell.sidecar("server-macos-arm64") call in src-tauri/src/main.rs).
const SIDECAR_NAME = "server-macos-arm64";

const ROOT = process.cwd();
const BUILD_DIR = resolve(ROOT, "src-tauri/.sidecar-build");
const BUNDLE = resolve(BUILD_DIR, "server.cjs");
const BLOB = resolve(BUILD_DIR, "sea-prep.blob");
const SEA_CONFIG = resolve(BUILD_DIR, "sea-config.json");
const OUT_DIR = resolve(ROOT, "src-tauri/binaries");
const OUT = resolve(OUT_DIR, `${SIDECAR_NAME}-${triple}`);

// The SEA sentinel fuse is version-specific (the hex suffix changes between
// Node releases), so we read the actual value out of the chosen node binary
// rather than hard-coding it.
const FUSE_RE = "NODE_SEA_FUSE_[0-9a-f][0-9a-f]*";

function run(cmd, args) {
  console.log(`  $ ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { stdio: "inherit" });
}

// SEA injection requires a node binary that contains the sentinel fuse. Builds
// from some package managers (e.g. Homebrew) strip it. The blob is also
// version-specific, so the SAME binary must generate the blob and serve as the
// base. getFuse() returns the binary's fuse string (or null if absent).
function getFuse(bin) {
  try {
    const out = execFileSync("grep", ["-a", "-o", "-m", "1", FUSE_RE, bin], {
      encoding: "utf8",
    });
    const m = out.split("\n").find((l) => /^NODE_SEA_FUSE_[0-9a-f]+$/.test(l.trim()));
    return m ? m.trim() : null;
  } catch {
    return null;
  }
}

function localOfficialNode() {
  const candidates = [process.execPath];
  const nvmDir = join(homedir(), ".nvm/versions/node");
  try {
    for (const v of readdirSync(nvmDir)) candidates.push(join(nvmDir, v, "bin/node"));
  } catch {}
  candidates.push("/usr/local/bin/node");
  const withFuse = candidates.filter((b) => existsSync(b) && getFuse(b));
  // Prefer the running node if it has the fuse; otherwise the newest candidate.
  if (withFuse.includes(process.execPath)) return process.execPath;
  withFuse.sort().reverse();
  return withFuse[0] || null;
}

function downloadOfficialNode() {
  const ver = process.version; // e.g. v25.9.0
  const dlArch = arch === "arm64" ? "arm64" : "x64";
  const name = `node-${ver}-darwin-${dlArch}`;
  const url = `https://nodejs.org/dist/${ver}/${name}.tar.gz`;
  const tarball = join(BUILD_DIR, `${name}.tar.gz`);
  console.log(`  downloading official node: ${url}`);
  run("curl", ["-fsSL", "-o", tarball, url]);
  run("tar", ["-xzf", tarball, "-C", BUILD_DIR]);
  const bin = join(BUILD_DIR, name, "bin", "node");
  if (!existsSync(bin) || !getFuse(bin)) {
    throw new Error(`Downloaded node at ${bin} is missing the SEA fuse`);
  }
  return bin;
}

function resolveOfficialNode() {
  const local = localOfficialNode();
  if (local) {
    console.log(`  using official node: ${local}`);
    return local;
  }
  console.log("  no local official node with SEA fuse found; downloading...");
  return downloadOfficialNode();
}

async function bundle() {
  console.log(`Bundling server -> single executable (${SIDECAR_NAME}-${triple})`);

  await rm(BUILD_DIR, { recursive: true, force: true });
  await mkdir(BUILD_DIR, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });

  // 1. Bundle ESM source + all deps into one CJS file.
  //    - fsevents is an optional native dep of chokidar; it cannot live in a
  //      JS blob, so mark it external. chokidar falls back to fs.watch when it
  //      is missing (require is wrapped in a try/catch upstream).
  //    - import.meta.url is shimmed for CJS so server/src/index.js's webDist
  //      fallback lookup resolves. Inside the .app that relative ../../web/dist
  //      path won't exist; instead the macOS app ships web/dist as a bundle
  //      resource and passes its path via the WEB_DIST env var, so the sidecar
  //      serves the SPA on its own origin (the webview is navigated there).
  console.log("[1/6] esbuild bundle...");
  await esbuild.build({
    entryPoints: ["server/src/index.js"],
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node20",
    outfile: BUNDLE,
    external: ["fsevents"],
    banner: {
      js: "const __IMPORT_META_URL__ = require('url').pathToFileURL(__filename).href;",
    },
    define: { "import.meta.url": "__IMPORT_META_URL__" },
    logLevel: "warning",
  });

  // 2. Write the SEA config.
  console.log("[2/6] write SEA config...");
  await writeFile(
    SEA_CONFIG,
    JSON.stringify(
      { main: BUNDLE, output: BLOB, disableExperimentalSEAWarning: true },
      null,
      2,
    ),
  );

  // 3. Generate the SEA blob using an official node (must have the fuse, and
  //    must match the base binary used in step 4).
  console.log("[3/6] generate SEA blob...");
  const officialNode = resolveOfficialNode();
  const fuse = getFuse(officialNode);
  if (!fuse) throw new Error(`Could not read SEA fuse from ${officialNode}`);
  console.log(`  fuse: ${fuse}`);
  run(officialNode, ["--experimental-sea-config", SEA_CONFIG]);

  // 4. Copy that same official node binary as the base executable.
  console.log("[4/6] copy node runtime...");
  await copyFile(officialNode, OUT);
  await chmod(OUT, 0o755);

  // 5. Remove the existing signature, inject the blob, then re-sign ad-hoc.
  //    macOS kills modified signed binaries, so the remove/re-sign is required.
  console.log("[5/6] inject blob (postject)...");
  run("codesign", ["--remove-signature", OUT]);
  run(resolve(ROOT, "node_modules/.bin/postject"), [
    OUT,
    "NODE_SEA_BLOB",
    BLOB,
    "--sentinel-fuse",
    fuse,
    "--macho-segment-name",
    "NODE_SEA",
  ]);

  // 6. Ad-hoc codesign so the binary runs on this machine and inside the .app.
  console.log("[6/6] ad-hoc codesign...");
  run("codesign", ["--sign", "-", OUT]);

  await rm(BUILD_DIR, { recursive: true, force: true });

  console.log(`\n✓ Self-contained server bundled to:`);
  console.log(`  ${OUT}`);
  console.log(`  Test: APP_CONFIG_DIR=/tmp/arr-test PORT=5199 "${OUT}" &  then  curl localhost:5199/api/health`);
}

bundle().catch((err) => {
  console.error("Failed to bundle server:", err);
  process.exit(1);
});
