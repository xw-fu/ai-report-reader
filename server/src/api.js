import express from "express";
import { stat, createReadStream, access, constants } from "node:fs";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";

const statAsync = promisify(stat);
const accessAsync = promisify(access);

const TYPE_HEADERS = {
  html: "text/html; charset=utf-8",
  md: "text/markdown; charset=utf-8",
};

function publicReport(r) {
  const { absPath, ...rest } = r;
  return rest;
}

export function createApiRouter(indexer, indexerManager = null) {
  const router = express.Router();

  // Helper to get the manager or fallback to null
  const getManager = () => indexerManager;

  // Helper to get the indexer (either from manager or direct)
  const getIndexer = () => {
    if (!indexerManager && !indexer) {
      throw new Error("No indexer or indexerManager available");
    }
    return indexer;
  };

  // Source CRUD endpoints (require IndexerManager)
  router.get("/api/sources", (req, res) => {
    const manager = getManager();
    if (!manager) {
      return res.status(501).json({ error: "Source management requires IndexerManager" });
    }
    res.json({ sources: manager.listSources() });
  });

  router.post("/api/sources", express.json(), async (req, res) => {
    const manager = getManager();
    if (!manager) {
      return res.status(501).json({ error: "Source management requires IndexerManager" });
    }

    const { path, label, watch } = req.body;

    if (!path) {
      return res.status(400).json({ error: "path is required" });
    }

    // Strict boolean validation for watch
    const watchValue = watch === true;

    // Convert to absolute path
    const absPath = resolve(path);

    // Validate path exists
    try {
      await accessAsync(absPath, constants.R_OK);
    } catch {
      return res.status(400).json({ error: "path does not exist or is not readable" });
    }

    // Validate path is a directory
    let stats;
    try {
      stats = await statAsync(absPath);
    } catch (err) {
      return res.status(400).json({ error: "failed to stat path" });
    }

    if (!stats.isDirectory()) {
      return res.status(400).json({ error: "path must be a directory" });
    }

    // Generate random 12-char hex ID
    const id = randomBytes(6).toString("hex");

    const source = {
      id,
      path: absPath,
      label: label || absPath,
      watch: watchValue
    };

    try {
      await manager.addSource(source);
      res.status(201).json({ source });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete("/api/sources/:id", async (req, res) => {
    const manager = getManager();
    if (!manager) {
      return res.status(501).json({ error: "Source management requires IndexerManager" });
    }

    try {
      await manager.removeSource(req.params.id);
      res.json({ success: true });
    } catch (err) {
      if (err.message.includes("not found")) {
        return res.status(404).json({ error: err.message });
      }
      res.status(500).json({ error: err.message });
    }
  });

  router.patch("/api/sources/:id", express.json(), (req, res) => {
    const manager = getManager();
    if (!manager) {
      return res.status(501).json({ error: "Source management requires IndexerManager" });
    }

    const { label, watch } = req.body;
    const updates = {};

    if (label !== undefined) {
      const trimmed = String(label).trim();
      if (!trimmed) {
        return res.status(400).json({ error: "label cannot be empty" });
      }
      updates.label = trimmed;
    }
    if (watch !== undefined) {
      updates.watch = watch === true;
    }

    try {
      const updated = manager.updateSource(req.params.id, updates);
      res.json({ source: updated });
    } catch (err) {
      if (err.message.includes("not found")) {
        return res.status(404).json({ error: err.message });
      }
      res.status(500).json({ error: err.message });
    }
  });

  router.get("/api/health", (req, res) => {
    const manager = getManager();

    if (manager) {
      const sources = manager.listSources();
      res.json({
        ok: true,
        mode: "multi-source",
        sourceCount: sources.length,
        totalReports: sources.reduce((sum, s) => sum + (s.reportCount || 0), 0)
      });
    } else {
      res.json({
        ok: true,
        mode: "single-source",
        root: indexer.rootPath,
        count: indexer.count()
      });
    }
  });

  router.get("/api/reports", (req, res) => {
    const manager = getManager();
    const sourceId = req.query.source;

    if (manager) {
      // Use IndexerManager
      const reports = manager.getReports(sourceId || null);
      res.json(reports.map(publicReport));
    } else {
      // Fallback to single indexer
      res.json(indexer.list().map(publicReport));
    }
  });

  router.get("/api/reports/:id", (req, res) => {
    const manager = getManager();

    const r = manager ? manager.getReport(req.params.id) : indexer.get(req.params.id);
    if (!r) return res.status(404).json({ error: "not found" });
    res.json(publicReport(r));
  });

  router.get("/raw/:id", async (req, res) => {
    const manager = getManager();

    const r = manager ? manager.getReport(req.params.id) : indexer.get(req.params.id);
    if (!r) return res.status(404).json({ error: "not found" });
    try {
      await statAsync(r.absPath);
    } catch {
      return res.status(404).json({ error: "file no longer exists" });
    }
    res.setHeader("Content-Type", TYPE_HEADERS[r.type]);
    createReadStream(r.absPath)
      .on("error", () => {
        if (!res.headersSent) res.status(500).end();
      })
      .pipe(res);
  });

  return router;
}
