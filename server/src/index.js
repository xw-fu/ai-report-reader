import { parseArgs } from "node:util";
import { stat } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { createIndex } from "./indexer.js";
import { createApp } from "./server.js";

async function main() {
  // Setup config directory - supports custom path via APP_CONFIG_DIR env var
  const defaultConfigDir = process.env.APP_CONFIG_DIR || join(process.cwd(), ".ai-report-reader");
  const configPath = join(defaultConfigDir, "config.json");

  const { values } = parseArgs({
    options: {
      root: { type: "string" },
      port: { type: "string", default: "5174" },
    },
    allowPositionals: false,
  });

  if (!values.root) {
    console.error("Error: --root <dir> is required");
    process.exit(2);
  }

  const root = resolve(values.root);
  let st;
  try {
    st = await stat(root);
  } catch {
    console.error(`Error: --root ${root} does not exist`);
    process.exit(2);
  }
  if (!st.isDirectory()) {
    console.error(`Error: --root ${root} is not a directory`);
    process.exit(2);
  }

  const port = Number(values.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    console.error(`Error: --port must be an integer 1-65535`);
    process.exit(2);
  }

  const indexer = await createIndex(root, { watch: true, configPath });
  const here = dirname(fileURLToPath(import.meta.url));
  // server/src/index.js -> ../../web/dist
  const webDist = resolve(here, "..", "..", "web", "dist");
  const webDistExists = await stat(webDist).then((s) => s.isDirectory()).catch(() => false);

  const app = createApp({ indexer, webDist: webDistExists ? webDist : null });

  const server = app.listen(port, "127.0.0.1", () => {
    console.log(
      `Watching ${root} (${indexer.count()} reports). Open http://localhost:${port}`,
    );
    if (!webDistExists) {
      console.log("(web bundle not built — run `npm run build`)");
    }
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Error: port ${port} is already in use. Try --port <other>.`);
    } else if (err.code === "EACCES") {
      console.error(`Error: permission denied to bind port ${port}. Try a port >= 1024.`);
    } else {
      console.error(`Error: ${err.message}`);
    }
    indexer.close().finally(() => process.exit(1));
  });

  let shuttingDown = false;
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      await new Promise((resolve) => server.close(resolve));
      await indexer.close();
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
