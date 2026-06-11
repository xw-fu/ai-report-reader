import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { IndexerManager } from "../src/IndexerManager.js";
import { createApp } from "../src/server.js";

let root1, root2, manager, app;

beforeEach(async () => {
  root1 = await mkdtemp(join(tmpdir(), "rr-src1-"));
  root2 = await mkdtemp(join(tmpdir(), "rr-src2-"));

  await mkdir(join(root1, "sub"));
  await writeFile(join(root1, "a.html"), "<title>Alpha</title><p>body</p>");
  await writeFile(join(root1, "sub", "b.md"), "# Bravo\n\ntext");

  await writeFile(join(root2, "c.html"), "<title>Charlie</title><p>data</p>");

  manager = new IndexerManager();
  await manager.initialize([
    { id: "src1", label: "Source One", path: root1, watch: false },
    { id: "src2", label: "Source Two", path: root2, watch: false }
  ]);

  app = createApp({ indexerManager: manager, webDist: null });
});

afterEach(async () => {
  await manager.close();
  await rm(root1, { recursive: true, force: true });
  await rm(root2, { recursive: true, force: true });
});

describe("GET /api/sources", () => {
  it("lists all sources with report counts", async () => {
    const res = await request(app).get("/api/sources");
    expect(res.status).toBe(200);
    expect(res.body.sources).toHaveLength(2);

    const src1 = res.body.sources.find(s => s.id === "src1");
    expect(src1).toMatchObject({
      id: "src1",
      label: "Source One",
      path: root1,
      watch: false,
      reportCount: 2
    });

    const src2 = res.body.sources.find(s => s.id === "src2");
    expect(src2).toMatchObject({
      id: "src2",
      label: "Source Two",
      path: root2,
      watch: false,
      reportCount: 1
    });
  });
});

describe("POST /api/sources", () => {
  let newRoot;

  beforeEach(async () => {
    newRoot = await mkdtemp(join(tmpdir(), "rr-new-"));
    await writeFile(join(newRoot, "d.md"), "# Delta");
  });

  afterEach(async () => {
    await rm(newRoot, { recursive: true, force: true });
  });

  it("adds a new source with absolute path", async () => {
    const res = await request(app)
      .post("/api/sources")
      .send({ path: newRoot, label: "New Source", watch: true });

    expect(res.status).toBe(201);
    expect(res.body.source).toMatchObject({
      label: "New Source",
      path: newRoot,
      watch: true
    });
    expect(res.body.source.id).toMatch(/^[0-9a-f]{12}$/);

    // Verify it was actually added
    const listRes = await request(app).get("/api/sources");
    expect(listRes.body.sources).toHaveLength(3);
  });

  it("converts relative path to absolute", async () => {
    const res = await request(app)
      .post("/api/sources")
      .send({ path: ".", label: "Current Dir", watch: false });

    expect(res.status).toBe(201);
    expect(res.body.source.path).toMatch(/^\//); // absolute path
  });

  it("validates path exists", async () => {
    const res = await request(app)
      .post("/api/sources")
      .send({ path: "/nonexistent/path", label: "Bad Path", watch: false });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  it("validates path is a directory", async () => {
    const filePath = join(newRoot, "d.md");
    const res = await request(app)
      .post("/api/sources")
      .send({ path: filePath, label: "File Not Dir", watch: false });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/directory/i);
  });

  it("requires path parameter", async () => {
    const res = await request(app)
      .post("/api/sources")
      .send({ label: "No Path", watch: false });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error");
  });
});

describe("DELETE /api/sources/:id", () => {
  it("removes a source", async () => {
    const res = await request(app).delete("/api/sources/src2");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });

    // Verify it was removed
    const listRes = await request(app).get("/api/sources");
    expect(listRes.body.sources).toHaveLength(1);
    expect(listRes.body.sources[0].id).toBe("src1");
  });

  it("returns 404 for unknown source", async () => {
    const res = await request(app).delete("/api/sources/unknown");
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
  });
});

describe("PATCH /api/sources/:id", () => {
  it("updates source label", async () => {
    const res = await request(app)
      .patch("/api/sources/src1")
      .send({ label: "Updated Label" });

    expect(res.status).toBe(200);
    expect(res.body.source).toMatchObject({
      id: "src1",
      label: "Updated Label",
      path: root1,
      watch: false
    });
  });

  it("updates source watch flag", async () => {
    const res = await request(app)
      .patch("/api/sources/src1")
      .send({ watch: true });

    expect(res.status).toBe(200);
    expect(res.body.source.watch).toBe(true);
  });

  it("updates both label and watch", async () => {
    const res = await request(app)
      .patch("/api/sources/src1")
      .send({ label: "New Label", watch: true });

    expect(res.status).toBe(200);
    expect(res.body.source).toMatchObject({
      id: "src1",
      label: "New Label",
      watch: true
    });
  });

  it("returns 404 for unknown source", async () => {
    const res = await request(app)
      .patch("/api/sources/unknown")
      .send({ label: "Test" });

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
  });

  it("ignores path changes", async () => {
    const res = await request(app)
      .patch("/api/sources/src1")
      .send({ path: "/new/path", label: "Changed" });

    expect(res.status).toBe(200);
    expect(res.body.source.path).toBe(root1); // unchanged
    expect(res.body.source.label).toBe("Changed");
  });
});

describe("GET /api/reports with source filter", () => {
  it("returns all reports when no source parameter", async () => {
    const res = await request(app).get("/api/reports");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3); // 2 from src1, 1 from src2
  });

  it("filters reports by source", async () => {
    const res = await request(app).get("/api/reports?source=src1");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.every(r => r.sourceId === "src1")).toBe(true);
  });

  it("returns empty array for source with no reports", async () => {
    // Add empty source
    const emptyRoot = await mkdtemp(join(tmpdir(), "rr-empty-"));
    await request(app)
      .post("/api/sources")
      .send({ path: emptyRoot, label: "Empty", watch: false });

    const sources = (await request(app).get("/api/sources")).body.sources;
    const emptySrc = sources.find(s => s.label === "Empty");

    const res = await request(app).get(`/api/reports?source=${emptySrc.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);

    await rm(emptyRoot, { recursive: true, force: true });
  });

  it("returns empty array for unknown source", async () => {
    const res = await request(app).get("/api/reports?source=unknown");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });
});

describe("GET /api/reports/:id with IndexerManager", () => {
  it("finds report across sources", async () => {
    const allReports = (await request(app).get("/api/reports")).body;
    const reportFromSrc2 = allReports.find(r => r.sourceId === "src2");

    const res = await request(app).get(`/api/reports/${reportFromSrc2.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reportFromSrc2.id);
    expect(res.body.sourceId).toBe("src2");
  });

  it("returns 404 for unknown report", async () => {
    const res = await request(app).get("/api/reports/deadbeef0000");
    expect(res.status).toBe(404);
  });
});

describe("GET /raw/:id with IndexerManager", () => {
  it("streams file from correct source", async () => {
    const allReports = (await request(app).get("/api/reports")).body;
    const reportFromSrc2 = allReports.find(r => r.sourceId === "src2");

    const res = await request(app).get(`/raw/${reportFromSrc2.id}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>Charlie</title>");
  });

  it("returns 404 for unknown report", async () => {
    const res = await request(app).get("/raw/deadbeef0000");
    expect(res.status).toBe(404);
  });
});

describe("backward compatibility with single indexer", () => {
  let legacyRoot, legacyIdx, legacyApp;

  beforeEach(async () => {
    const { createIndex } = await import("../src/indexer.js");
    legacyRoot = await mkdtemp(join(tmpdir(), "rr-legacy-"));
    await writeFile(join(legacyRoot, "legacy.html"), "<title>Legacy</title>");
    legacyIdx = await createIndex(legacyRoot, { watch: false });
    legacyApp = createApp({ indexer: legacyIdx, webDist: null });
  });

  afterEach(async () => {
    await legacyIdx.close();
    await rm(legacyRoot, { recursive: true, force: true });
  });

  it("GET /api/reports works with single indexer", async () => {
    const res = await request(legacyApp).get("/api/reports");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("GET /api/reports/:id works with single indexer", async () => {
    const allReports = (await request(legacyApp).get("/api/reports")).body;
    const res = await request(legacyApp).get(`/api/reports/${allReports[0].id}`);
    expect(res.status).toBe(200);
  });

  it("GET /raw/:id works with single indexer", async () => {
    const allReports = (await request(legacyApp).get("/api/reports")).body;
    const res = await request(legacyApp).get(`/raw/${allReports[0].id}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>Legacy</title>");
  });

  it("source endpoints return 501 with single indexer", async () => {
    const res = await request(legacyApp).get("/api/sources");
    expect(res.status).toBe(501);
    expect(res.body.error).toMatch(/IndexerManager/i);
  });
});
