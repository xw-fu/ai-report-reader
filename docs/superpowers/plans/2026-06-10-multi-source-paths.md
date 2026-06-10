# Multi-Source Paths Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable users to add and manage multiple source paths through a settings UI instead of requiring a single `--root` CLI argument.

**Architecture:** Replace the single indexer with an IndexerManager that manages multiple indexer instances (one per source). Config file at `~/.ai-report-reader/config.json` persists sources. Frontend adds a settings page for CRUD operations on sources and a source selector to filter views.

**Tech Stack:** Node.js, Express, React, TypeScript, Vitest

---

## File Structure

**Backend (New):**
- `server/src/configManager.js` - Config file I/O (load, save, validate)
- `server/src/indexerManager.js` - Manages multiple indexer instances
- `server/test/configManager.test.js` - Tests for ConfigManager
- `server/test/indexerManager.test.js` - Tests for IndexerManager

**Backend (Modified):**
- `server/src/indexer.js` - Add sourceId to report objects
- `server/src/server.js` - Add API endpoints for source CRUD
- `server/src/index.js` - Use IndexerManager, remove --root arg
- `server/test/server.test.js` - Tests for new API endpoints

**Frontend (New):**
- `web/src/hooks/useSources.ts` - Hook for fetching/managing sources
- `web/src/ui/SourceSelector.tsx` - Dropdown to select active source
- `web/src/ui/SourceDialog.tsx` - Modal for add/edit source
- `web/src/views/SettingsView.tsx` - Settings page with source list

**Frontend (Modified):**
- `web/src/api.ts` - Add source CRUD API functions
- `web/src/hooks/useReports.ts` - Add optional sourceId parameter
- `web/src/App.tsx` - Add /settings route
- `web/src/shell/AppShell.tsx` - Add source selector and settings link

---

## Task 1: ConfigManager - File I/O

**Files:**
- Create: `server/src/configManager.js`
- Create: `server/test/configManager.test.js`

- [ ] **Step 1: Write failing test for config file creation**

```javascript
// server/test/configManager.test.js
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ConfigManager } from "../src/configManager.js";

describe("ConfigManager", () => {
  let tmpDir;
  let configPath;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "config-test-"));
    configPath = join(tmpDir, "config.json");
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("creates config file with empty sources if not exists", async () => {
    const cm = new ConfigManager(configPath);
    const config = await cm.load();
    expect(config).toEqual({ sources: [] });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- server/test/configManager.test.js`  
Expected: FAIL with "Cannot find module '../src/configManager.js'"

- [ ] **Step 3: Create ConfigManager with load method**

```javascript
// server/src/configManager.js
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export class ConfigManager {
  constructor(configPath) {
    this.configPath = configPath;
  }

  async load() {
    try {
      const data = await readFile(this.configPath, "utf8");
      return JSON.parse(data);
    } catch (err) {
      if (err.code === "ENOENT") {
        const defaultConfig = { sources: [] };
        await mkdir(dirname(this.configPath), { recursive: true });
        await writeFile(this.configPath, JSON.stringify(defaultConfig, null, 2));
        return defaultConfig;
      }
      throw err;
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- server/test/configManager.test.js`  
Expected: PASS

- [ ] **Step 5: Write failing test for save method**

```javascript
// server/test/configManager.test.js (add to existing describe block)
it("saves config to file", async () => {
  const cm = new ConfigManager(configPath);
  await cm.load();
  const config = {
    sources: [
      { id: "abc123", label: "Test", path: "/tmp/test", watch: true }
    ]
  };
  await cm.save(config);
  const loaded = await cm.load();
  expect(loaded).toEqual(config);
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm run test -- server/test/configManager.test.js`  
Expected: FAIL with "cm.save is not a function"

- [ ] **Step 7: Implement save method**

```javascript
// server/src/configManager.js (add to ConfigManager class)
async save(config) {
  await writeFile(this.configPath, JSON.stringify(config, null, 2));
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm run test -- server/test/configManager.test.js`  
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add server/src/configManager.js server/test/configManager.test.js
git commit -m "feat(server): add ConfigManager for config file I/O"
```

---

## Task 2: IndexerManager - Multi-Indexer Management

**Files:**
- Create: `server/src/indexerManager.js`
- Create: `server/test/indexerManager.test.js`

- [ ] **Step 1: Write failing test for IndexerManager initialization**

```javascript
// server/test/indexerManager.test.js
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { IndexerManager } from "../src/indexerManager.js";

describe("IndexerManager", () => {
  let tmpDir;
  let testPath1;
  let testPath2;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "indexer-test-"));
    testPath1 = join(tmpDir, "source1");
    testPath2 = join(tmpDir, "source2");
    mkdirSync(testPath1);
    mkdirSync(testPath2);
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("initializes with empty sources", async () => {
    const im = new IndexerManager();
    await im.initialize([]);
    expect(im.listSources()).toEqual([]);
  });

  it("initializes with sources from config", async () => {
    const sources = [
      { id: "src1", label: "Source 1", path: testPath1, watch: true }
    ];
    const im = new IndexerManager();
    await im.initialize(sources);
    const list = im.listSources();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("src1");
    expect(list[0].label).toBe("Source 1");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "Cannot find module '../src/indexerManager.js'"

- [ ] **Step 3: Create IndexerManager with initialize and listSources**

```javascript
// server/src/indexerManager.js
import { createIndex } from "./indexer.js";

export class IndexerManager {
  constructor() {
    this.indexers = new Map();
  }

  async initialize(sources) {
    for (const source of sources) {
      try {
        const indexer = await createIndex(source.path, { watch: source.watch, sourceId: source.id });
        this.indexers.set(source.id, { source, indexer });
      } catch (err) {
        console.warn(`[IndexerManager] Failed to initialize source ${source.id}:`, err.message);
      }
    }
  }

  listSources() {
    return Array.from(this.indexers.values()).map(({ source, indexer }) => ({
      id: source.id,
      label: source.label,
      path: source.path,
      watch: source.watch,
      reportCount: indexer.count()
    }));
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 5: Write failing test for addSource**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("adds a new source", async () => {
  const im = new IndexerManager();
  await im.initialize([]);
  const source = { id: "new1", label: "New Source", path: testPath1, watch: true };
  await im.addSource(source);
  const list = im.listSources();
  expect(list).toHaveLength(1);
  expect(list[0].id).toBe("new1");
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "im.addSource is not a function"

- [ ] **Step 7: Implement addSource**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
async addSource(source) {
  if (this.indexers.has(source.id)) {
    throw new Error(`Source ${source.id} already exists`);
  }
  const indexer = await createIndex(source.path, { watch: source.watch, sourceId: source.id });
  this.indexers.set(source.id, { source, indexer });
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 9: Write failing test for removeSource**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("removes a source", async () => {
  const sources = [
    { id: "src1", label: "Source 1", path: testPath1, watch: true }
  ];
  const im = new IndexerManager();
  await im.initialize(sources);
  await im.removeSource("src1");
  expect(im.listSources()).toEqual([]);
});
```

- [ ] **Step 10: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "im.removeSource is not a function"

- [ ] **Step 11: Implement removeSource**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
async removeSource(id) {
  const entry = this.indexers.get(id);
  if (!entry) {
    throw new Error(`Source ${id} not found`);
  }
  await entry.indexer.close();
  this.indexers.delete(id);
}
```

- [ ] **Step 12: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 13: Write failing test for getReports (all sources)**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("gets reports from all sources", async () => {
  writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
  writeFileSync(join(testPath2, "report2.md"), "# Test 2");
  const sources = [
    { id: "src1", label: "Source 1", path: testPath1, watch: false },
    { id: "src2", label: "Source 2", path: testPath2, watch: false }
  ];
  const im = new IndexerManager();
  await im.initialize(sources);
  const reports = im.getReports();
  expect(reports).toHaveLength(2);
  expect(reports.map(r => r.sourceId).sort()).toEqual(["src1", "src2"]);
});
```

- [ ] **Step 14: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "im.getReports is not a function"

- [ ] **Step 15: Implement getReports**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
getReports(sourceId = null) {
  if (sourceId) {
    const entry = this.indexers.get(sourceId);
    if (!entry) return [];
    return entry.indexer.list();
  }
  const allReports = [];
  for (const { indexer } of this.indexers.values()) {
    allReports.push(...indexer.list());
  }
  return allReports.sort((a, b) => b.mtime - a.mtime);
}
```

- [ ] **Step 16: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 17: Write failing test for getReports (single source)**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("gets reports from specific source", async () => {
  writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
  writeFileSync(join(testPath2, "report2.md"), "# Test 2");
  const sources = [
    { id: "src1", label: "Source 1", path: testPath1, watch: false },
    { id: "src2", label: "Source 2", path: testPath2, watch: false }
  ];
  const im = new IndexerManager();
  await im.initialize(sources);
  const reports = im.getReports("src1");
  expect(reports).toHaveLength(1);
  expect(reports[0].sourceId).toBe("src1");
});
```

- [ ] **Step 18: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 19: Write failing test for getReport by ID**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("gets a report by ID from any source", async () => {
  writeFileSync(join(testPath1, "report1.html"), "<h1>Test 1</h1>");
  const sources = [
    { id: "src1", label: "Source 1", path: testPath1, watch: false }
  ];
  const im = new IndexerManager();
  await im.initialize(sources);
  const allReports = im.getReports();
  const report = im.getReport(allReports[0].id);
  expect(report).toBeDefined();
  expect(report.sourceId).toBe("src1");
});
```

- [ ] **Step 20: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "im.getReport is not a function"

- [ ] **Step 21: Implement getReport**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
getReport(id) {
  for (const { indexer } of this.indexers.values()) {
    const report = indexer.get(id);
    if (report) return report;
  }
  return null;
}
```

- [ ] **Step 22: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 23: Write failing test for close**

```javascript
// server/test/indexerManager.test.js (add to describe block)
it("closes all indexers", async () => {
  const sources = [
    { id: "src1", label: "Source 1", path: testPath1, watch: true }
  ];
  const im = new IndexerManager();
  await im.initialize(sources);
  await im.close();
  expect(im.listSources()).toEqual([]);
});
```

- [ ] **Step 24: Run test to verify it fails**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: FAIL with "im.close is not a function"

- [ ] **Step 25: Implement close**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
async close() {
  const promises = [];
  for (const { indexer } of this.indexers.values()) {
    promises.push(indexer.close());
  }
  await Promise.all(promises);
  this.indexers.clear();
}
```

- [ ] **Step 26: Run test to verify it passes**

Run: `npm run test -- server/test/indexerManager.test.js`  
Expected: PASS

- [ ] **Step 27: Commit**

```bash
git add server/src/indexerManager.js server/test/indexerManager.test.js
git commit -m "feat(server): add IndexerManager for multi-source management"
```

---

## Task 3: Update Indexer to Include sourceId

**Files:**
- Modify: `server/src/indexer.js:89-148`

- [ ] **Step 1: Update createIndex to accept and store sourceId**

```javascript
// server/src/indexer.js (modify createIndex function signature and return object)
export async function createIndex(rootPath, { watch = true, sourceId = null } = {}) {
  const map = new Map();

  const initial = await scanRoot(rootPath);
  for (const r of initial) {
    if (sourceId) r.sourceId = sourceId;
    map.set(r.id, r);
  }

  let watcher = null;
  if (watch) {
    watcher = chokidar.watch(rootPath, {
      ignoreInitial: true,
      followSymlinks: false,
      ignored: (p) => p.split(sep).some((seg) => seg.startsWith(".")),
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 30 },
    });

    const onUpsert = async (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      try {
        const r = await buildReport(absPath, rootPath);
        if (sourceId) r.sourceId = sourceId;
        map.set(r.id, r);
      } catch (err) {
        console.warn(`[indexer] watcher failed to upsert ${absPath}:`, err.message);
      }
    };

    const onUnlink = (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      const relPosix = toPosix(relative(rootPath, absPath));
      const id = idFor(relPosix);
      map.delete(id);
    };

    watcher.on("add", onUpsert);
    watcher.on("change", onUpsert);
    watcher.on("unlink", onUnlink);

    await new Promise((resolve, reject) => {
      watcher.once("ready", resolve);
      watcher.once("error", reject);
    });
  }

  return {
    rootPath,
    list() {
      return [...map.values()].sort((a, b) => b.mtime - a.mtime);
    },
    get(id) {
      return map.get(id);
    },
    count() {
      return map.size;
    },
    async close() {
      if (watcher) await watcher.close();
    },
  };
}
```

- [ ] **Step 2: Run existing tests to verify nothing broke**

Run: `npm run test -- server/test/indexer.test.js`  
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add server/src/indexer.js
git commit -m "feat(server): add sourceId support to indexer"
```

---

## Task 4: Add Source CRUD API Endpoints

**Files:**
- Modify: `server/src/server.js`
- Modify: `server/test/server.test.js`

- [ ] **Step 1: Write failing test for GET /api/sources**

```javascript
// server/test/server.test.js (add to existing describe block)
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import request from "supertest";
import { createApp } from "../src/server.js";
import { IndexerManager } from "../src/indexerManager.js";

describe("Source API endpoints", () => {
  let tmpDir;
  let testPath;
  let app;
  let indexerManager;

  beforeEach(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), "api-test-"));
    testPath = join(tmpDir, "source1");
    mkdirSync(testPath);
    indexerManager = new IndexerManager();
    await indexerManager.initialize([
      { id: "test1", label: "Test Source", path: testPath, watch: false }
    ]);
    app = createApp({ indexerManager });
  });

  afterEach(async () => {
    await indexerManager.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/sources returns list of sources", async () => {
    const res = await request(app).get("/api/sources");
    expect(res.status).toBe(200);
    expect(res.body.sources).toHaveLength(1);
    expect(res.body.sources[0].id).toBe("test1");
    expect(res.body.sources[0].label).toBe("Test Source");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- server/test/server.test.js`  
Expected: FAIL with 404 or similar

- [ ] **Step 3: Update createApp to accept indexerManager**

```javascript
// server/src/server.js (modify createApp function signature)
export function createApp({ indexerManager = null, indexer = null, webDist = null } = {}) {
  const app = express();
  app.use(express.json());

  // Backward compatibility: use indexer if indexerManager not provided
  const getIndexerManager = () => indexerManager;
  const getIndexer = () => indexer;

  // ... existing middleware ...
```

- [ ] **Step 4: Add GET /api/sources endpoint**

```javascript
// server/src/server.js (add before existing routes)
app.get("/api/sources", (req, res) => {
  const im = getIndexerManager();
  if (!im) {
    return res.status(500).json({ error: "IndexerManager not available" });
  }
  const sources = im.listSources();
  res.json({ sources });
});
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- server/test/server.test.js`  
Expected: PASS

- [ ] **Step 6: Write failing test for POST /api/sources**

```javascript
// server/test/server.test.js (add to Source API endpoints describe block)
it("POST /api/sources adds a new source", async () => {
  const newPath = join(tmpDir, "source2");
  mkdirSync(newPath);
  const res = await request(app)
    .post("/api/sources")
    .send({ label: "New Source", path: newPath, watch: false });
  expect(res.status).toBe(201);
  expect(res.body.source.label).toBe("New Source");
  expect(res.body.source.id).toBeDefined();
});
```

- [ ] **Step 7: Run test to verify it fails**

Run: `npm run test -- server/test/server.test.js`  
Expected: FAIL with 404

- [ ] **Step 8: Add POST /api/sources endpoint**

```javascript
// server/src/server.js (add after GET /api/sources)
import { randomBytes } from "node:crypto";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";

app.post("/api/sources", async (req, res) => {
  const im = getIndexerManager();
  if (!im) {
    return res.status(500).json({ error: "IndexerManager not available" });
  }

  const { label, path, watch = true } = req.body;
  if (!label || !path) {
    return res.status(400).json({ error: "label and path are required" });
  }

  const absPath = resolve(path);
  try {
    const st = await stat(absPath);
    if (!st.isDirectory()) {
      return res.status(400).json({ error: "path must be a directory" });
    }
  } catch (err) {
    if (err.code === "ENOENT") {
      return res.status(400).json({ error: "path does not exist" });
    }
    return res.status(400).json({ error: `Cannot access path: ${err.message}` });
  }

  const id = randomBytes(6).toString("hex");
  const source = { id, label, path: absPath, watch };

  try {
    await im.addSource(source);
    res.status(201).json({ source });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- [ ] **Step 9: Run test to verify it passes**

Run: `npm run test -- server/test/server.test.js`  
Expected: PASS

- [ ] **Step 10: Write failing test for DELETE /api/sources/:id**

```javascript
// server/test/server.test.js (add to Source API endpoints describe block)
it("DELETE /api/sources/:id removes a source", async () => {
  const sources = indexerManager.listSources();
  const id = sources[0].id;
  const res = await request(app).delete(`/api/sources/${id}`);
  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  const updatedSources = indexerManager.listSources();
  expect(updatedSources).toHaveLength(0);
});
```

- [ ] **Step 11: Run test to verify it fails**

Run: `npm run test -- server/test/server.test.js`  
Expected: FAIL with 404

- [ ] **Step 12: Add DELETE /api/sources/:id endpoint**

```javascript
// server/src/server.js (add after POST /api/sources)
app.delete("/api/sources/:id", async (req, res) => {
  const im = getIndexerManager();
  if (!im) {
    return res.status(500).json({ error: "IndexerManager not available" });
  }

  const { id } = req.params;
  try {
    await im.removeSource(id);
    res.json({ success: true });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});
```

- [ ] **Step 13: Run test to verify it passes**

Run: `npm run test -- server/test/server.test.js`  
Expected: PASS

- [ ] **Step 14: Write failing test for PATCH /api/sources/:id**

```javascript
// server/test/server.test.js (add to Source API endpoints describe block)
it("PATCH /api/sources/:id updates source metadata", async () => {
  const sources = indexerManager.listSources();
  const id = sources[0].id;
  const res = await request(app)
    .patch(`/api/sources/${id}`)
    .send({ label: "Updated Label" });
  expect(res.status).toBe(200);
  expect(res.body.source.label).toBe("Updated Label");
});
```

- [ ] **Step 15: Run test to verify it fails**

Run: `npm run test -- server/test/server.test.js`  
Expected: FAIL with 404

- [ ] **Step 16: Add updateSource method to IndexerManager**

```javascript
// server/src/indexerManager.js (add to IndexerManager class)
updateSource(id, updates) {
  const entry = this.indexers.get(id);
  if (!entry) {
    throw new Error(`Source ${id} not found`);
  }
  if (updates.label !== undefined) {
    entry.source.label = updates.label;
  }
  if (updates.watch !== undefined) {
    entry.source.watch = updates.watch;
  }
  return entry.source;
}
```

- [ ] **Step 17: Add PATCH /api/sources/:id endpoint**

```javascript
// server/src/server.js (add after DELETE /api/sources/:id)
app.patch("/api/sources/:id", (req, res) => {
  const im = getIndexerManager();
  if (!im) {
    return res.status(500).json({ error: "IndexerManager not available" });
  }

  const { id } = req.params;
  const { label, watch } = req.body;
  try {
    const source = im.updateSource(id, { label, watch });
    res.json({ source });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});
```

- [ ] **Step 18: Run test to verify it passes**

Run: `npm run test -- server/test/server.test.js`  
Expected: PASS

- [ ] **Step 19: Update GET /api/reports to support ?source query**

```javascript
// server/src/server.js (modify existing /api/reports endpoint)
app.get("/api/reports", (req, res) => {
  const im = getIndexerManager();
  const idx = getIndexer();
  
  if (im) {
    const { source } = req.query;
    const reports = im.getReports(source || null);
    res.json({ reports });
  } else if (idx) {
    // Backward compatibility
    const reports = idx.list();
    res.json({ reports });
  } else {
    res.status(500).json({ error: "No indexer available" });
  }
});
```

- [ ] **Step 20: Write failing test for GET /api/reports?source=id**

```javascript
// server/test/server.test.js (add to Source API endpoints describe block)
import { writeFileSync } from "node:fs";

it("GET /api/reports?source=id returns filtered reports", async () => {
  const source2Path = join(tmpDir, "source2");
  mkdirSync(source2Path);
  writeFileSync(join(testPath, "report1.html"), "<h1>Test 1</h1>");
  writeFileSync(join(source2Path, "report2.html"), "<h1>Test 2</h1>");
  
  await indexerManager.addSource({ 
    id: "test2", 
    label: "Source 2", 
    path: source2Path, 
    watch: false 
  });

  const res = await request(app).get("/api/reports?source=test1");
  expect(res.status).toBe(200);
  expect(res.body.reports).toHaveLength(1);
  expect(res.body.reports[0].sourceId).toBe("test1");
});
```

- [ ] **Step 21: Run test to verify it passes**

Run: `npm run test -- server/test/server.test.js`  
Expected: PASS

- [ ] **Step 22: Update GET /api/report/:id to use IndexerManager**

```javascript
// server/src/server.js (modify existing /api/report/:id endpoint)
app.get("/api/report/:id", (req, res) => {
  const im = getIndexerManager();
  const idx = getIndexer();

  const report = im ? im.getReport(req.params.id) : idx?.get(req.params.id);
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }
  res.json({ report });
});
```

- [ ] **Step 23: Update GET /raw/:id to use IndexerManager**

```javascript
// server/src/server.js (modify existing /raw/:id endpoint)
app.get("/raw/:id", (req, res) => {
  const im = getIndexerManager();
  const idx = getIndexer();

  const report = im ? im.getReport(req.params.id) : idx?.get(req.params.id);
  if (!report) {
    return res.status(404).send("Not found");
  }
  res.sendFile(report.absPath);
});
```

- [ ] **Step 24: Run all tests to verify nothing broke**

Run: `npm run test`  
Expected: All tests PASS

- [ ] **Step 25: Commit**

```bash
git add server/src/server.js server/test/server.test.js server/src/indexerManager.js
git commit -m "feat(server): add source CRUD API endpoints"
```

---

## Task 5: Update Server Startup to Use Config

**Files:**
- Modify: `server/src/index.js`
- Create: `server/src/persistence.js`

- [ ] **Step 1: Create persistence layer for config integration**

```javascript
// server/src/persistence.js
import { homedir } from "node:os";
import { join } from "node:path";
import { ConfigManager } from "./configManager.js";
import { IndexerManager } from "./indexerManager.js";

const DEFAULT_CONFIG_PATH = join(homedir(), ".ai-report-reader", "config.json");

export async function loadIndexerManager(configPath = DEFAULT_CONFIG_PATH) {
  const cm = new ConfigManager(configPath);
  const config = await cm.load();
  
  const im = new IndexerManager();
  await im.initialize(config.sources);
  
  // Wire up persistence: save config when sources change
  const originalAddSource = im.addSource.bind(im);
  const originalRemoveSource = im.removeSource.bind(im);
  const originalUpdateSource = im.updateSource.bind(im);

  im.addSource = async (source) => {
    await originalAddSource(source);
    config.sources.push(source);
    await cm.save(config);
  };

  im.removeSource = async (id) => {
    await originalRemoveSource(id);
    config.sources = config.sources.filter(s => s.id !== id);
    await cm.save(config);
  };

  im.updateSource = (id, updates) => {
    const source = originalUpdateSource(id, updates);
    const idx = config.sources.findIndex(s => s.id === id);
    if (idx >= 0) {
      config.sources[idx] = source;
      cm.save(config);
    }
    return source;
  };

  return im;
}
```

- [ ] **Step 2: Update server/src/index.js to use config**

```javascript
// server/src/index.js (replace main function)
import { parseArgs } from "node:util";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { createApp } from "./server.js";
import { loadIndexerManager } from "./persistence.js";

async function main() {
  const { values } = parseArgs({
    options: {
      port: { type: "string", default: "5174" },
    },
    allowPositionals: false,
  });

  const port = Number(values.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    console.error(`Error: --port must be an integer 1-65535`);
    process.exit(2);
  }

  const indexerManager = await loadIndexerManager();
  const sources = indexerManager.listSources();
  
  const here = dirname(fileURLToPath(import.meta.url));
  const webDist = resolve(here, "..", "..", "web", "dist");
  const webDistExists = await stat(webDist).then((s) => s.isDirectory()).catch(() => false);

  const app = createApp({ indexerManager, webDist: webDistExists ? webDist : null });

  const server = app.listen(port, "127.0.0.1", () => {
    if (sources.length === 0) {
      console.log(`No sources configured. Open http://localhost:${port} and go to Settings to add source paths.`);
    } else {
      const totalReports = sources.reduce((sum, s) => sum + s.reportCount, 0);
      console.log(
        `Watching ${sources.length} source(s) with ${totalReports} report(s). Open http://localhost:${port}`,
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
```

- [ ] **Step 3: Test server startup manually**

Run: `npm run dev:server`  
Expected: Server starts, shows "No sources configured" message

- [ ] **Step 4: Commit**

```bash
git add server/src/index.js server/src/persistence.js
git commit -m "feat(server): load sources from config file, remove --root arg"
```

---

## Task 6: Frontend API Client for Sources

**Files:**
- Modify: `web/src/api.ts`

- [ ] **Step 1: Add type definitions for Source**

```typescript
// web/src/api.ts (add near existing types)
export interface Source {
  id: string;
  label: string;
  path: string;
  watch: boolean;
  reportCount: number;
}

export interface SourceInput {
  label: string;
  path: string;
  watch?: boolean;
}
```

- [ ] **Step 2: Add getSources function**

```typescript
// web/src/api.ts (add after existing functions)
export async function getSources(): Promise<Source[]> {
  const res = await fetch("/api/sources");
  if (!res.ok) throw new Error(`Failed to fetch sources: ${res.statusText}`);
  const data = await res.json();
  return data.sources;
}
```

- [ ] **Step 3: Add addSource function**

```typescript
// web/src/api.ts
export async function addSource(input: SourceInput): Promise<Source> {
  const res = await fetch("/api/sources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to add source: ${res.statusText}`);
  }
  const data = await res.json();
  return data.source;
}
```

- [ ] **Step 4: Add deleteSource function**

```typescript
// web/src/api.ts
export async function deleteSource(id: string): Promise<void> {
  const res = await fetch(`/api/sources/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to delete source: ${res.statusText}`);
  }
}
```

- [ ] **Step 5: Add updateSource function**

```typescript
// web/src/api.ts
export async function updateSource(
  id: string,
  updates: Partial<Pick<Source, "label" | "watch">>
): Promise<Source> {
  const res = await fetch(`/api/sources/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to update source: ${res.statusText}`);
  }
  const data = await res.json();
  return data.source;
}
```

- [ ] **Step 6: Commit**

```bash
git add web/src/api.ts
git commit -m "feat(web): add source CRUD API client functions"
```

---

## Task 7: useSources Hook

**Files:**
- Create: `web/src/hooks/useSources.ts`

- [ ] **Step 1: Create useSources hook**

```typescript
// web/src/hooks/useSources.ts
import { useState, useEffect, useCallback } from "react";
import { getSources, addSource, deleteSource, updateSource, Source, SourceInput } from "../api";

export function useSources() {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchSources = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getSources();
      setSources(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  const add = useCallback(async (input: SourceInput) => {
    const source = await addSource(input);
    setSources((prev) => [...prev, source]);
    return source;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteSource(id);
    setSources((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const update = useCallback(async (id: string, updates: Partial<Pick<Source, "label" | "watch">>) => {
    const updated = await updateSource(id, updates);
    setSources((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  }, []);

  return {
    sources,
    loading,
    error,
    refresh: fetchSources,
    add,
    remove,
    update,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/hooks/useSources.ts
git commit -m "feat(web): add useSources hook for source management"
```

---

## Task 8: SourceSelector Component

**Files:**
- Create: `web/src/ui/SourceSelector.tsx`

- [ ] **Step 1: Create SourceSelector component**

```typescript
// web/src/ui/SourceSelector.tsx
import { Source } from "../api";

interface SourceSelectorProps {
  sources: Source[];
  selectedId: string | null;
  onChange: (id: string | null) => void;
}

export function SourceSelector({ sources, selectedId, onChange }: SourceSelectorProps) {
  return (
    <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700">
      <select
        value={selectedId || ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
      >
        <option value="">All Sources</option>
        {sources.map((source) => (
          <option key={source.id} value={source.id}>
            {source.label} ({source.reportCount})
          </option>
        ))}
      </select>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/ui/SourceSelector.tsx
git commit -m "feat(web): add SourceSelector dropdown component"
```

---

## Task 9: SourceDialog Component

**Files:**
- Create: `web/src/ui/SourceDialog.tsx`

- [ ] **Step 1: Create SourceDialog component**

```typescript
// web/src/ui/SourceDialog.tsx
import { useState, useEffect } from "react";
import { Source, SourceInput } from "../api";

interface SourceDialogProps {
  open: boolean;
  source?: Source;
  onClose: () => void;
  onSave: (input: SourceInput) => Promise<void>;
}

export function SourceDialog({ open, source, onClose, onSave }: SourceDialogProps) {
  const [label, setLabel] = useState("");
  const [path, setPath] = useState("");
  const [watch, setWatch] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (source) {
        setLabel(source.label);
        setPath(source.path);
        setWatch(source.watch);
      } else {
        setLabel("");
        setPath("");
        setWatch(true);
      }
      setError("");
    }
  }, [open, source]);

  const handleSave = async () => {
    if (!label.trim()) {
      setError("Label is required");
      return;
    }
    if (!path.trim()) {
      setError("Path is required");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({ label: label.trim(), path: path.trim(), watch });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">
          {source ? "Edit Source" : "Add Source"}
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Label
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              placeholder="e.g., Work Reports"
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Path
            </label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
              placeholder="/absolute/path/to/reports"
              disabled={saving || !!source}
            />
            {source && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Path cannot be changed after creation
              </p>
            )}
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="watch"
              checked={watch}
              onChange={(e) => setWatch(e.target.checked)}
              className="mr-2"
              disabled={saving}
            />
            <label htmlFor="watch" className="text-sm text-gray-700 dark:text-gray-300">
              Watch for file changes
            </label>
          </div>

          {error && (
            <div className="text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
            disabled={saving}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/ui/SourceDialog.tsx
git commit -m "feat(web): add SourceDialog modal for add/edit source"
```

---

## Task 10: SettingsView Page

**Files:**
- Create: `web/src/views/SettingsView.tsx`

- [ ] **Step 1: Create SettingsView component**

```typescript
// web/src/views/SettingsView.tsx
import { useState } from "react";
import { useSources } from "../hooks/useSources";
import { SourceDialog } from "../ui/SourceDialog";
import { Source } from "../api";

export function SettingsView() {
  const { sources, loading, error, add, remove, update } = useSources();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | undefined>();

  const handleAdd = () => {
    setEditingSource(undefined);
    setDialogOpen(true);
  };

  const handleEdit = (source: Source) => {
    setEditingSource(source);
    setDialogOpen(true);
  };

  const handleDelete = async (source: Source) => {
    const confirmed = window.confirm(
      `Delete "${source.label}"? This will remove ${source.reportCount} report(s) from the list.`
    );
    if (confirmed) {
      try {
        await remove(source.id);
      } catch (err) {
        alert(`Failed to delete source: ${(err as Error).message}`);
      }
    }
  };

  const handleSave = async (input: { label: string; path: string; watch?: boolean }) => {
    if (editingSource) {
      await update(editingSource.id, { label: input.label, watch: input.watch });
    } else {
      await add(input);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-gray-600 dark:text-gray-400">
        Loading sources...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-red-600 dark:text-red-400">
        Error loading sources: {error.message}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-2xl font-semibold mb-6 text-gray-900 dark:text-gray-100">
        Settings
      </h1>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
            Sources
          </h2>
          <button
            onClick={handleAdd}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Add Source
          </button>
        </div>

        {sources.length === 0 ? (
          <div className="text-gray-600 dark:text-gray-400 py-8 text-center">
            No sources configured. Click "Add Source" to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {sources.map((source) => (
              <div
                key={source.id}
                className="border border-gray-300 dark:border-gray-600 rounded p-4 bg-white dark:bg-gray-800"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900 dark:text-gray-100">
                      {source.label}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 font-mono mt-1">
                      {source.path}
                    </p>
                    <div className="flex gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                      <span>{source.reportCount} report(s)</span>
                      <span>{source.watch ? "Watching" : "Not watching"}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => handleEdit(source)}
                      className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(source)}
                      className="px-3 py-1 text-sm border border-red-300 dark:border-red-600 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SourceDialog
        open={dialogOpen}
        source={editingSource}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/views/SettingsView.tsx
git commit -m "feat(web): add SettingsView page for source management"
```

---

## Task 11: Update useReports to Support sourceId

**Files:**
- Modify: `web/src/hooks/useReports.ts`

- [ ] **Step 1: Update useReports to accept sourceId parameter**

```typescript
// web/src/hooks/useReports.ts (modify hook signature and fetch logic)
import { useState, useEffect } from "react";
import { getReports, Report } from "../api";

export function useReports(sourceId?: string | null) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const url = sourceId ? `/api/reports?source=${sourceId}` : "/api/reports";
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = await res.json();
        if (!cancelled) {
          setReports(data.reports);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch reports:", err);
          setReports([]);
          setLoading(false);
        }
      }
    };

    load();
    const timer = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [sourceId]);

  return { reports, loading };
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/hooks/useReports.ts
git commit -m "feat(web): add sourceId parameter to useReports hook"
```

---

## Task 12: Wire Everything Together in App and AppShell

**Files:**
- Modify: `web/src/App.tsx`
- Modify: `web/src/shell/AppShell.tsx`

- [ ] **Step 1: Add /settings route to App.tsx**

```typescript
// web/src/App.tsx (add import and route)
import { SettingsView } from "./views/SettingsView";

// Add route inside <Routes> element
<Route path="/settings" element={<SettingsView />} />
```

- [ ] **Step 2: Create context for selected source**

```typescript
// web/src/App.tsx (add at top of file after imports)
import { createContext, useState, useContext, ReactNode } from "react";

interface SourceContextType {
  selectedSourceId: string | null;
  setSelectedSourceId: (id: string | null) => void;
}

const SourceContext = createContext<SourceContextType>({
  selectedSourceId: null,
  setSelectedSourceId: () => {},
});

export function useSelectedSource() {
  return useContext(SourceContext);
}

function SourceProvider({ children }: { children: ReactNode }) {
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(() => {
    return localStorage.getItem("selectedSourceId");
  });

  const setSource = (id: string | null) => {
    setSelectedSourceId(id);
    if (id) {
      localStorage.setItem("selectedSourceId", id);
    } else {
      localStorage.removeItem("selectedSourceId");
    }
  };

  return (
    <SourceContext.Provider value={{ selectedSourceId, setSelectedSourceId: setSource }}>
      {children}
    </SourceContext.Provider>
  );
}
```

- [ ] **Step 3: Wrap App with SourceProvider**

```typescript
// web/src/App.tsx (modify App component)
export default function App() {
  return (
    <SourceProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<ShellWithHotkeys />}>
            <Route path="/" element={<HomeView />} />
            <Route path="/all" element={<BrowseView scope="all" />} />
            <Route path="/all/:id" element={<BrowseView scope="all" />} />
            <Route path="/folder/:name" element={<BrowseView scope="folder" />} />
            <Route path="/folder/:name/:id" element={<BrowseView scope="folder" />} />
            <Route path="/pinned" element={<BrowseView scope="pinned" />} />
            <Route path="/pinned/:id" element={<BrowseView scope="pinned" />} />
            <Route path="/recent" element={<BrowseView scope="recent" />} />
            <Route path="/recent/:id" element={<BrowseView scope="recent" />} />
            <Route path="/r/:id" element={<FocusView />} />
            <Route path="/settings" element={<SettingsView />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SourceProvider>
  );
}
```

- [ ] **Step 4: Update AppShell to include SourceSelector and Settings link**

```typescript
// web/src/shell/AppShell.tsx (add imports)
import { useSources } from "../hooks/useSources";
import { SourceSelector } from "../ui/SourceSelector";
import { useSelectedSource } from "../App";
import { Link, useLocation } from "react-router-dom";
```

- [ ] **Step 5: Add SourceSelector and Settings link to sidebar**

```typescript
// web/src/shell/AppShell.tsx (modify component)
export function AppShell({ onOpenPalette }: AppShellProps) {
  const { sources } = useSources();
  const { selectedSourceId, setSelectedSourceId } = useSelectedSource();
  const location = useLocation();

  return (
    <>
      <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
        <header className="border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between bg-white dark:bg-gray-800">
          {/* existing header content */}
        </header>
        
        <div className="flex flex-1 overflow-hidden">
          <aside className="w-64 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-col">
            <SourceSelector
              sources={sources}
              selectedId={selectedSourceId}
              onChange={setSelectedSourceId}
            />
            
            {/* existing sidebar navigation */}
            
            <div className="mt-auto border-t border-gray-200 dark:border-gray-700">
              <Link
                to="/settings"
                className={`block px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  location.pathname === "/settings"
                    ? "bg-gray-100 dark:bg-gray-700 text-blue-600 dark:text-blue-400"
                    : "text-gray-700 dark:text-gray-300"
                }`}
              >
                Settings
              </Link>
            </div>
          </aside>

          <main className="flex-1 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 6: Update BrowseView to use selectedSourceId**

```typescript
// web/src/views/BrowseView.tsx (modify to use source context)
import { useSelectedSource } from "../App";

export function BrowseView({ scope }: BrowseViewProps) {
  const { selectedSourceId } = useSelectedSource();
  const { reports } = useReports(selectedSourceId);
  
  // rest of component unchanged
}
```

- [ ] **Step 7: Update ShellWithHotkeys to use selectedSourceId**

```typescript
// web/src/App.tsx (modify ShellWithHotkeys)
function ShellWithHotkeys() {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedSourceId } = useSelectedSource();
  const { reports } = useReports(selectedSourceId);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // rest of component unchanged
}
```

- [ ] **Step 8: Run dev server and test manually**

Run: `npm run dev:server` in one terminal, `npm run dev:web` in another  
Test: Open http://localhost:5173, go to Settings, add a source, verify it appears in selector

- [ ] **Step 9: Commit**

```bash
git add web/src/App.tsx web/src/shell/AppShell.tsx web/src/views/BrowseView.tsx
git commit -m "feat(web): integrate source selector and settings page"
```

---

## Task 13: Integration Tests

**Files:**
- Create: `web/src/views/SettingsView.integration.test.tsx`

- [ ] **Step 1: Write integration test for adding source**

```typescript
// web/src/views/SettingsView.integration.test.tsx
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import { SettingsView } from "./SettingsView";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("SettingsView integration", () => {
  let tmpDir: string;
  let testPath: string;

  beforeAll(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "settings-test-"));
    testPath = join(tmpDir, "reports");
    mkdirSync(testPath);
  });

  afterAll(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("adds a source through the UI", async () => {
    const user = userEvent.setup();
    render(
      <BrowserRouter>
        <SettingsView />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Settings")).toBeInTheDocument();
    });

    const addButton = screen.getByText("Add Source");
    await user.click(addButton);

    const labelInput = screen.getByPlaceholderText(/Work Reports/i);
    const pathInput = screen.getByPlaceholderText(/absolute\/path/i);

    await user.type(labelInput, "Test Source");
    await user.type(pathInput, testPath);

    const saveButton = screen.getByText("Save");
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText("Test Source")).toBeInTheDocument();
      expect(screen.getByText(testPath)).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run integration test**

Run: `npm run test -- web/src/views/SettingsView.integration.test.tsx`  
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add web/src/views/SettingsView.integration.test.tsx
git commit -m "test(web): add integration test for SettingsView"
```

---

## Task 14: Update README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update Quick start section**

```markdown
## Quick start

```bash
npm install
npm run build
npm start
# Server starts with no sources configured
# Open http://localhost:5174 and go to Settings to add source paths
```

Optional: `--port 5180`.

**Note:** The `--root` argument has been removed. Manage source paths through the Settings page in the UI.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: update README for multi-source paths"
```

---

## Self-Review

**Spec Coverage:**
- ✅ Config file at ~/.ai-report-reader/config.json
- ✅ ConfigManager for config I/O
- ✅ IndexerManager managing multiple indexers
- ✅ Each report includes sourceId
- ✅ API endpoints: GET/POST/DELETE/PATCH /api/sources
- ✅ Modified /api/reports to support ?source parameter
- ✅ Modified /api/report/:id and /raw/:id to search all sources
- ✅ SourceSelector component for filtering
- ✅ Settings page for source management
- ✅ SourceDialog for add/edit
- ✅ useSources hook
- ✅ Updated useReports to accept sourceId
- ✅ Removed --root argument
- ✅ Startup with empty config handled
- ✅ Path validation in API
- ✅ Error handling and feedback

**Placeholder Check:** No TBD, TODO, or incomplete sections found.

**Type Consistency:** All interface fields and function signatures match across tasks.

**All requirements from the spec are covered in the plan.**
