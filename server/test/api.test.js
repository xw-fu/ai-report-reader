import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { createIndex } from "../src/indexer.js";
import { IndexerManager } from "../src/indexerManager.js";
import { createApp } from "../src/server.js";

let root, idx, app;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "rr-api-"));
  await mkdir(join(root, "sub"));
  await writeFile(join(root, "a.html"), "<title>Alpha</title><p>body</p>");
  await writeFile(join(root, "sub", "b.md"), "# Bravo\n\ntext");
  idx = await createIndex(root, { watch: false });
  app = createApp({ indexer: idx, webDist: null });
});

afterEach(async () => {
  await idx.close();
  await rm(root, { recursive: true, force: true });
});

describe("GET /api/health", () => {
  it("returns ok with root and count in single-source mode", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.mode).toBe("single-source");
    expect(res.body.count).toBe(2);
    expect(res.body.root).toBe(root);
  });

  it("returns ok with sourceCount and totalReports in multi-source mode", async () => {
    const source1 = await mkdtemp(join(tmpdir(), "rr-source-1-"));
    const source2 = await mkdtemp(join(tmpdir(), "rr-source-2-"));

    try {
      await writeFile(join(source1, "a.html"), "<title>Report 1</title>");
      await writeFile(join(source2, "b.html"), "<title>Report 2</title>");

      const manager = new IndexerManager();
      const id1 = randomBytes(6).toString("hex");
      const id2 = randomBytes(6).toString("hex");
      await manager.addSource({ id: id1, path: source1, label: "Source 1", watch: false });
      await manager.addSource({ id: id2, path: source2, label: "Source 2", watch: false });

      const appWithManager = createApp({ indexer: null, indexerManager: manager, webDist: null });
      const res = await request(appWithManager).get("/api/health");

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.mode).toBe("multi-source");
      expect(res.body.sourceCount).toBe(2);
      expect(typeof res.body.totalReports).toBe("number");

      await manager.close();
    } finally {
      await rm(source1, { recursive: true, force: true });
      await rm(source2, { recursive: true, force: true });
    }
  });
});

describe("GET /api/reports", () => {
  it("returns all reports without absPath", async () => {
    const res = await request(app).get("/api/reports");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    for (const r of res.body) {
      expect(r).not.toHaveProperty("absPath");
      expect(r).toHaveProperty("id");
      expect(r).toHaveProperty("title");
      expect(r).toHaveProperty("relPath");
      expect(r).toHaveProperty("type");
      expect(r).toHaveProperty("folder");
      expect(r).toHaveProperty("mtime");
      expect(r).toHaveProperty("sizeBytes");
    }
  });

  it("sorts by mtime desc", async () => {
    const res = await request(app).get("/api/reports");
    const mtimes = res.body.map((r) => r.mtime);
    expect(mtimes).toEqual([...mtimes].sort((a, b) => b - a));
  });
});

describe("GET /api/reports/:id", () => {
  it("returns one report", async () => {
    const list = (await request(app).get("/api/reports")).body;
    const target = list[0];
    const res = await request(app).get(`/api/reports/${target.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(target.id);
    expect(res.body).not.toHaveProperty("absPath");
  });

  it("404s on unknown id", async () => {
    const res = await request(app).get("/api/reports/deadbeef0000");
    expect(res.status).toBe(404);
  });
});

describe("GET /raw/:id", () => {
  it("streams html with text/html content-type", async () => {
    const list = (await request(app).get("/api/reports")).body;
    const html = list.find((r) => r.type === "html");
    const res = await request(app).get(`/raw/${html.id}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain("<title>Alpha</title>");
  });

  it("streams markdown with text/markdown content-type", async () => {
    const list = (await request(app).get("/api/reports")).body;
    const md = list.find((r) => r.type === "md");
    const res = await request(app).get(`/raw/${md.id}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/markdown/);
    expect(res.text).toContain("# Bravo");
  });

  it("404s on unknown id", async () => {
    const res = await request(app).get("/raw/deadbeef0000");
    expect(res.status).toBe(404);
  });

  it("404s when file vanished after indexing", async () => {
    const list = (await request(app).get("/api/reports")).body;
    const target = list[0];
    await rm(join(root, target.relPath));
    const res = await request(app).get(`/raw/${target.id}`);
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/sources/:id - label validation", () => {
  it("rejects empty label", async () => {
    const manager = new IndexerManager();
    const source1 = await mkdtemp(join(tmpdir(), "rr-source-patch-"));

    try {
      await writeFile(join(source1, "a.html"), "<title>Report</title>");
      const id = randomBytes(6).toString("hex");
      await manager.addSource({ id, path: source1, label: "Original Label", watch: false });
      const sources = manager.listSources();
      const sourceId = sources[0].id;

      const appWithManager = createApp({ indexer: null, indexerManager: manager, webDist: null });
      const res = await request(appWithManager)
        .patch(`/api/sources/${sourceId}`)
        .send({ label: "" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("label cannot be empty");

      await manager.close();
    } finally {
      await rm(source1, { recursive: true, force: true });
    }
  });

  it("rejects whitespace-only label", async () => {
    const manager = new IndexerManager();
    const source1 = await mkdtemp(join(tmpdir(), "rr-source-patch-ws-"));

    try {
      await writeFile(join(source1, "a.html"), "<title>Report</title>");
      const id = randomBytes(6).toString("hex");
      await manager.addSource({ id, path: source1, label: "Original Label", watch: false });
      const sources = manager.listSources();
      const sourceId = sources[0].id;

      const appWithManager = createApp({ indexer: null, indexerManager: manager, webDist: null });
      const res = await request(appWithManager)
        .patch(`/api/sources/${sourceId}`)
        .send({ label: "   " });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("label cannot be empty");

      await manager.close();
    } finally {
      await rm(source1, { recursive: true, force: true });
    }
  });

  it("accepts and trims valid label", async () => {
    const manager = new IndexerManager();
    const source1 = await mkdtemp(join(tmpdir(), "rr-source-patch-valid-"));

    try {
      await writeFile(join(source1, "a.html"), "<title>Report</title>");
      const id = randomBytes(6).toString("hex");
      await manager.addSource({ id, path: source1, label: "Original Label", watch: false });
      const sources = manager.listSources();
      const sourceId = sources[0].id;

      const appWithManager = createApp({ indexer: null, indexerManager: manager, webDist: null });
      const res = await request(appWithManager)
        .patch(`/api/sources/${sourceId}`)
        .send({ label: "  New Label  " });

      expect(res.status).toBe(200);
      expect(res.body.source.label).toBe("New Label");

      await manager.close();
    } finally {
      await rm(source1, { recursive: true, force: true });
    }
  });
});
