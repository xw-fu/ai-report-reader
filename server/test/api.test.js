import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createIndex } from "../src/indexer.js";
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
  it("returns ok with root and count", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.count).toBe(2);
    expect(res.body.root).toBe(root);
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
