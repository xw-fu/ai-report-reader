import { parseArgs } from "node:util";
import { stat } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadIndexerManager } from "./persistence.js";
import { createApp } from "./server.js";

async function main() {
  // Setup config directory - supports custom path via APP_CONFIG_DIR env var
  const defaultConfigDir = process.env.APP_CONFIG_DIR || join(process.cwd(), ".ai-report-reader");
  const configPath = join(defaultConfigDir, "config.json");

  const { values } = parseArgs({
    options: {
      // Default to the PORT env var (set by the macOS app when it picks a free
      // port) and fall back to 5174; an explicit --port always overrides.
      port: { type: "string", default: process.env.PORT || "5174" },
    },
    allowPositionals: false,
  });

  const port = Number(values.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    console.error(`Error: --port must be an integer 1-65535`);
    process.exit(2);
  }

  const indexerManager = await loadIndexerManager(configPath);
  const sources = indexerManager.listSources();
  const totalReports = sources.reduce((sum, s) => sum + s.reportCount, 0);

  const here = dirname(fileURLToPath(import.meta.url));
  // Prefer an explicit WEB_DIST (set by the macOS app, which ships web/dist as a
  // bundle resource so the sidecar can serve the SPA on its own origin) and fall
  // back to the repo layout (server/src/index.js -> ../../web/dist) for
  // `npm start` and local dev.
  const webDistCandidates = [
    process.env.WEB_DIST,
    resolve(here, "..", "..", "web", "dist"),
  ].filter(Boolean);
  let webDist = null;
  for (const candidate of webDistCandidates) {
    if (await stat(candidate).then((s) => s.isDirectory()).catch(() => false)) {
      webDist = candidate;
      break;
    }
  }
  const webDistExists = webDist !== null;

  const app = createApp({ indexerManager, webDist });

  const server = app.listen(port, "127.0.0.1", () => {
    if (sources.length === 0) {
      console.log(`No sources configured. Open http://localhost:${port} to add sources.`);
    } else {
      console.log(
        `Loaded ${sources.length} source(s) with ${totalReports} total report(s). Open http://localhost:${port}`,
      );
    }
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
    indexerManager.close().finally(() => process.exit(1));
  });

  let shuttingDown = false;
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      await new Promise((resolve) => server.close(resolve));
      await indexerManager.close();
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
