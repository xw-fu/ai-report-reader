import express from "express";
import { stat, createReadStream } from "node:fs";
import { promisify } from "node:util";

const statAsync = promisify(stat);

const TYPE_HEADERS = {
  html: "text/html; charset=utf-8",
  md: "text/markdown; charset=utf-8",
};

function publicReport(r) {
  const { absPath, ...rest } = r;
  return rest;
}

export function createApiRouter(indexer) {
  const router = express.Router();

  router.get("/api/health", (req, res) => {
    res.json({
      ok: true,
      root: indexer.rootPath,
      count: indexer.count(),
    });
  });

  router.get("/api/reports", (req, res) => {
    res.json(indexer.list().map(publicReport));
  });

  router.get("/api/reports/:id", (req, res) => {
    const r = indexer.get(req.params.id);
    if (!r) return res.status(404).json({ error: "not found" });
    res.json(publicReport(r));
  });

  router.get("/raw/:id", async (req, res) => {
    const r = indexer.get(req.params.id);
    if (!r) return res.status(404).json({ error: "not found" });
    try {
      await statAsync(r.absPath);
    } catch {
      return res.status(404).json({ error: "file no longer exists" });
    }
    res.setHeader("Content-Type", TYPE_HEADERS[r.type] || "application/octet-stream");
    createReadStream(r.absPath)
      .on("error", () => {
        if (!res.headersSent) res.status(500).end();
      })
      .pipe(res);
  });

  return router;
}
