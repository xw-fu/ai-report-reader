import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { IndexerManager } from "../src/indexerManager.js";

describe("IndexerManager", () => {
  let tmpDir;
  let testPath1;
  let testPath2;
  let instances = []; // Track all instances

  beforeEach(() => {
    instances = [];
    tmpDir = mkdtempSync(join(tmpdir(), "indexer-test-"));
    testPath1 = join(tmpDir, "source1");
    testPath2 = join(tmpDir, "source2");
    mkdirSync(testPath1);
    mkdirSync(testPath2);
  });

  afterEach(async () => {
    // Close all instances before filesystem cleanup
    await Promise.all(instances.map(im => im.close()));
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("initializes with empty sources", async () => {
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize([]);
    expect(im.listSources()).toEqual([]);
  });

  it("initializes with sources from config", async () => {
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: true }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    const list = im.listSources();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("src1");
    expect(list[0].label).toBe("Source 1");
  });

  it("adds a new source", async () => {
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize([]);
    const source = { id: "new1", label: "New Source", path: testPath1, watch: true };
    await im.addSource(source);
    const list = im.listSources();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("new1");
  });

  it("removes a source", async () => {
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: true }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    await im.removeSource("src1");
    expect(im.listSources()).toEqual([]);
  });

  it("gets reports from all sources", async () => {
    writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
    writeFileSync(join(testPath2, "report2.md"), "# Test 2");
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: false },
      { id: "src2", label: "Source 2", path: testPath2, watch: false }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    const reports = im.getReports();
    expect(reports).toHaveLength(2);
    expect(reports.map(r => r.sourceId).sort()).toEqual(["src1", "src2"]);
  });

  it("gets reports from specific source", async () => {
    writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
    writeFileSync(join(testPath2, "report2.md"), "# Test 2");
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: false },
      { id: "src2", label: "Source 2", path: testPath2, watch: false }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    const reports = im.getReports("src1");
    expect(reports).toHaveLength(1);
    expect(reports[0].sourceId).toBe("src1");
  });

  it("gets a report by ID from any source", async () => {
    writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: false }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    const allReports = im.getReports();
    const report = im.getReport(allReports[0].id);
    expect(report).toBeDefined();
    expect(report.sourceId).toBe("src1");
  });

  it("closes all indexers", async () => {
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: true }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);
    await im.close();
    expect(im.listSources()).toEqual([]);
  });

  it("updates source metadata", async () => {
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: true }
    ];
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize(sources);

    const updated = im.updateSource("src1", { label: "Updated Label", watch: false });
    expect(updated.label).toBe("Updated Label");
    expect(updated.watch).toBe(false);

    const list = im.listSources();
    expect(list[0].label).toBe("Updated Label");
  });

  it("throws error when updating non-existent source", async () => {
    const im = new IndexerManager();
    instances.push(im);
    await im.initialize([]);

    expect(() => im.updateSource("nonexistent", { label: "Foo" })).toThrow("Source nonexistent not found");
  });
});
