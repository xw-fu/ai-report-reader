#!/usr/bin/env node
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, cp } from "node:fs/promises";
import { resolve } from "node:path";

const execAsync = promisify(exec);

const ARCH = process.arch === "arm64" ? "arm64" : "x64";
const PLATFORM = process.platform;
const OUTPUT_NAME = `server-${PLATFORM}-${ARCH}`;
const OUTPUT_DIR = "src-tauri/binaries";
const OUTPUT_PATH = `${OUTPUT_DIR}/${OUTPUT_NAME}`;

async function bundle() {
  console.log(`Bundling server for ${PLATFORM}-${ARCH}...`);

  // Create output directory
  await mkdir(OUTPUT_DIR, { recursive: true });

  // Create a standalone server directory with:
  // 1. Server source code
  // 2. node_modules (pruned for production)
  // 3. Wrapper script to start the server

  const serverDist = OUTPUT_PATH;

  // Create the distribution directory structure
  await mkdir(`${serverDist}/src`, { recursive: true });
  await mkdir(`${serverDist}/node_modules`, { recursive: true });

  // Copy server source
  await cp("server/src", `${serverDist}/src`, { recursive: true });

  // Copy production dependencies
  console.log("Installing production dependencies...");
  await execAsync("npm --workspace server install --omit=dev", { stdio: "inherit" });

  // Copy node_modules from root (workspace installs to root)
  const neededModules = ["express", "chokidar", "node-html-parser"];
  for (const mod of neededModules) {
    try {
      await cp(
        `node_modules/${mod}`,
        `${serverDist}/node_modules/${mod}`,
        { recursive: true }
      );
      console.log(`  ✓ Copied ${mod}`);
    } catch (e) {
      console.warn(`  ✗ Could not copy ${mod}: ${e.message}`);
    }
  }

  // Create package.json for the bundled server
  const packageJson = {
    type: "module",
    main: "src/index.js",
  };
  await import("fs/promises").then((fs) =>
    fs.writeFile(
      `${serverDist}/package.json`,
      JSON.stringify(packageJson, null, 2)
    )
  );

  // Create a wrapper shell script
  const wrapperScript = `#!/bin/sh
# Wrapper script for bundled server
DIR="$(cd "$(dirname "$0")" && pwd)"
exec node "$DIR/src/index.js" "$@"
`;
  await import("fs/promises").then((fs) =>
    fs.writeFile(`${serverDist}/server`, wrapperScript, { mode: 0o755 })
  );

  // Verify executable permissions
  try {
    const { stdout } = await execAsync(`ls -l ${serverDist}/server`);
    console.log(`  Wrapper permissions: ${stdout.trim()}`);

    // Double-check and force if needed
    await execAsync(`chmod +x ${serverDist}/server`);
  } catch (e) {
    console.warn(`  Warning: Could not verify permissions: ${e.message}`);
  }

  console.log(`✓ Server bundled to ${OUTPUT_PATH}`);
  console.log(`  Wrapper script: ${OUTPUT_PATH}/server (executable)`);
  console.log(`  Run with: ${OUTPUT_PATH}/server --root <dir> --port <port>`);
}

bundle().catch((err) => {
  console.error("Failed to bundle server:", err);
  process.exit(1);
});
