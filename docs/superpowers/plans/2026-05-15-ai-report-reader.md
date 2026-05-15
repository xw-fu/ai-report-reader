# AI Report Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a small local web service that lists, searches, and displays AI-generated HTML and markdown reports from a single root directory tree.

**Architecture:** Node.js Express backend with an in-memory indexer (chokidar-watched), exposing a JSON API + raw file route, and a Vite + React + TypeScript SPA served by the same Express process. CLI entry: `node server.js --root <dir> [--port N]`. Binds to `127.0.0.1` only.

**Tech Stack:** Node 20+, Express 4, chokidar 3, node-html-parser, vitest. React 18, Vite 5, TypeScript 5, Tailwind CSS 3, react-markdown, remark-gfm, rehype-highlight.

**Spec:** `docs/superpowers/specs/2026-05-15-ai-report-reader-design.md`

---

## File map

**Server (Node ESM):**
- `package.json` — root workspaces (`server`, `web`), shared scripts
- `.gitignore`, `README.md`
- `server/package.json`
- `server/src/parseTitle.js` — pure HTML/MD title extraction
- `server/src/indexer.js` — recursive scan, chokidar watcher, in-memory `Map<id, Report>`
- `server/src/api.js` — Express router with `/api/reports`, `/api/reports/:id`, `/raw/:id`, `/api/health`
- `server/src/server.js` — Express app factory (no listen) — `createApp({ indexer, webDist })`
- `server/src/index.js` — CLI entry: parse flags, validate root, build app, listen on 127.0.0.1
- `server/test/parseTitle.test.js`
- `server/test/indexer.test.js`
- `server/test/api.test.js`

**Web (React + Vite + TS):**
- `web/package.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/tsconfig.node.json`
- `web/index.html`
- `web/tailwind.config.js`, `web/postcss.config.js`
- `web/src/main.tsx`
- `web/src/App.tsx` — list ⇄ detail toggle via `useState`
- `web/src/index.css` — Tailwind directives
- `web/src/api.ts` — typed `fetch` helpers + `Report` type
- `web/src/hooks/useReports.ts`
- `web/src/components/ReportList.tsx`
- `web/src/components/ReportRow.tsx`
- `web/src/components/DetailView.tsx`
- `web/src/components/HtmlViewer.tsx`
- `web/src/components/MarkdownViewer.tsx`
- `web/src/util/time.ts` — `relativeTime(mtime)`

Tests live in `server/test/`. Frontend tests are out of scope for v1 (per spec).

---

## Task 1: Repo scaffold + workspaces

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `README.md`

- [ ] **Step 1: Write `.gitignore`**

```
node_modules/
dist/
.DS_Store
*.log
.env
```

- [ ] **Step 2: Write root `package.json`**

```json
{
  "name": "ai-report-reader",
  "private": true,
  "type": "module",
  "workspaces": ["server", "web"],
  "scripts": {
    "dev:server": "npm --workspace server run dev",
    "dev:web": "npm --workspace web run dev",
    "build": "npm --workspace web run build",
    "start": "npm --workspace server run start",
    "test": "npm --workspace server run test"
  }
}
```

- [ ] **Step 3: Write minimal `README.md`**

```markdown
# AI Report Reader

Local web service to list, search, and view AI-generated HTML and markdown reports.

## Usage

```bash
npm install
npm run build
npm start -- --root /path/to/reports
```

Open http://localhost:5174.

## Dev

```bash
npm run dev:server -- --root /path/to/reports   # port 5174
npm run dev:web                                  # vite, port 5173, proxies /api and /raw to 5174
```
```

- [ ] **Step 4: Commit**

```bash
git add package.json .gitignore README.md
git commit -m "chore: scaffold workspaces + readme"
```

---

## Task 2: Server workspace + vitest

**Files:**
- Create: `server/package.json`
- Create: `server/vitest.config.js`

- [ ] **Step 1: Write `server/package.json`**

```json
{
  "name": "@ai-report-reader/server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "dev": "node --watch src/index.js",
    "start": "node src/index.js",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "chokidar": "^3.6.0",
    "express": "^4.19.2",
    "node-html-parser": "^6.1.13"
  },
  "devDependencies": {
    "supertest": "^7.0.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 2: Write `server/vitest.config.js`**

```js
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.js"],
  },
});
```

- [ ] **Step 3: Install deps**

Run from repo root:

```bash
npm install
```

Expected: `node_modules/` populated; no errors.

- [ ] **Step 4: Sanity check — vitest runs (with no tests)**

Run:

```bash
npm --workspace server run test
```

Expected: vitest reports "No test files found". Exit code 1 is OK at this point.

- [ ] **Step 5: Commit**

```bash
git add server/package.json server/vitest.config.js package-lock.json
git commit -m "chore(server): vitest + deps"
```

---

## Task 3: parseTitle — failing tests

**Files:**
- Create: `server/test/parseTitle.test.js`

- [ ] **Step 1: Write the failing tests**

```js
import { describe, it, expect } from "vitest";
import { parseHtmlTitle, parseMdTitle } from "../src/parseTitle.js";

describe("parseHtmlTitle", () => {
  it("returns the <title> when present", () => {
    const html = "<html><head><title>My Report</title></head><body>x</body></html>";
    expect(parseHtmlTitle(html)).toBe("My Report");
  });

  it("trims whitespace inside <title>", () => {
    const html = "<title>\n  Padded  \n</title>";
    expect(parseHtmlTitle(html)).toBe("Padded");
  });

  it("falls back to the first <h1> when <title> is missing", () => {
    const html = "<html><body><h1>Heading One</h1><p>x</p></body></html>";
    expect(parseHtmlTitle(html)).toBe("Heading One");
  });

  it("returns null when neither <title> nor <h1> is present", () => {
    expect(parseHtmlTitle("<html><body><p>nothing</p></body></html>")).toBeNull();
  });

  it("returns null on empty string", () => {
    expect(parseHtmlTitle("")).toBeNull();
  });

  it("does not throw on malformed HTML", () => {
    expect(() => parseHtmlTitle("<title>oops")).not.toThrow();
  });
});

describe("parseMdTitle", () => {
  it("returns the first level-1 heading", () => {
    expect(parseMdTitle("# Hello\n\ncontent")).toBe("Hello");
  });

  it("ignores blank lines before the heading", () => {
    expect(parseMdTitle("\n\n# Hello")).toBe("Hello");
  });

  it("ignores ## (level 2) headings", () => {
    expect(parseMdTitle("## Sub\n\n# Real")).toBe("Real");
  });

  it("strips trailing # if present", () => {
    expect(parseMdTitle("# Title #")).toBe("Title");
  });

  it("returns null when no # heading is found", () => {
    expect(parseMdTitle("just a paragraph\n\nanother")).toBeNull();
  });

  it("returns null on empty string", () => {
    expect(parseMdTitle("")).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm --workspace server run test -- parseTitle
```

Expected: FAIL with "Cannot find module '../src/parseTitle.js'" or similar.

- [ ] **Step 3: Commit failing tests**

```bash
git add server/test/parseTitle.test.js
git commit -m "test(server): parseTitle expectations"
```

---

## Task 4: parseTitle — implementation

**Files:**
- Create: `server/src/parseTitle.js`

- [ ] **Step 1: Write the implementation**

```js
import { parse } from "node-html-parser";

export function parseHtmlTitle(html) {
  if (!html) return null;
  try {
    const root = parse(html);
    const titleEl = root.querySelector("title");
    if (titleEl) {
      const text = titleEl.text.trim();
      if (text) return text;
    }
    const h1 = root.querySelector("h1");
    if (h1) {
      const text = h1.text.trim();
      if (text) return text;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseMdTitle(md) {
  if (!md) return null;
  const lines = md.split(/\r?\n/);
  for (const line of lines) {
    const m = /^# +(.+?)(?: +#+)?\s*$/.exec(line);
    if (m) return m[1].trim();
  }
  return null;
}
```

- [ ] **Step 2: Run tests to verify they pass**

Run:

```bash
npm --workspace server run test -- parseTitle
```

Expected: 12 tests passed.

- [ ] **Step 3: Commit**

```bash
git add server/src/parseTitle.js
git commit -m "feat(server): parseTitle for html and markdown"
```

---

## Task 5: Indexer — scan tests

**Files:**
- Create: `server/test/indexer.test.js`

- [ ] **Step 1: Write the failing tests**

```js
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanRoot, buildReport } from "../src/indexer.js";

let root;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "rr-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("scanRoot", () => {
  it("returns empty array for empty dir", async () => {
    expect(await scanRoot(root)).toEqual([]);
  });

  it("finds .html, .htm, .md, .markdown; ignores others", async () => {
    await writeFile(join(root, "a.html"), "<title>A</title>");
    await writeFile(join(root, "b.htm"), "<title>B</title>");
    await writeFile(join(root, "c.md"), "# C");
    await writeFile(join(root, "d.markdown"), "# D");
    await writeFile(join(root, "e.txt"), "ignored");
    await writeFile(join(root, "f.png"), "ignored");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath).sort()).toEqual([
      "a.html",
      "b.htm",
      "c.md",
      "d.markdown",
    ]);
  });

  it("recurses into subdirectories", async () => {
    await mkdir(join(root, "sub", "deep"), { recursive: true });
    await writeFile(join(root, "top.html"), "<title>Top</title>");
    await writeFile(join(root, "sub", "mid.md"), "# Mid");
    await writeFile(join(root, "sub", "deep", "low.html"), "<title>Low</title>");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath).sort()).toEqual([
      "sub/deep/low.html",
      "sub/mid.md",
      "top.html",
    ]);
  });

  it("ignores dotfiles and dotdirs", async () => {
    await mkdir(join(root, ".hidden"));
    await writeFile(join(root, ".hidden", "x.html"), "<title>X</title>");
    await writeFile(join(root, ".secret.md"), "# Secret");
    await writeFile(join(root, "visible.html"), "<title>V</title>");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath)).toEqual(["visible.html"]);
  });
});

describe("buildReport", () => {
  it("populates all fields", async () => {
    const abs = join(root, "research", "x.html");
    await mkdir(join(root, "research"));
    await writeFile(abs, "<title>Eval</title>");
    const r = await buildReport(abs, root);
    expect(r.relPath).toBe("research/x.html");
    expect(r.absPath).toBe(abs);
    expect(r.title).toBe("Eval");
    expect(r.type).toBe("html");
    expect(r.folder).toBe("research");
    expect(typeof r.mtime).toBe("number");
    expect(r.sizeBytes).toBeGreaterThan(0);
    expect(r.id).toMatch(/^[0-9a-f]{12}$/);
  });

  it("falls back to filename when title cannot be parsed", async () => {
    const abs = join(root, "no-title.html");
    await writeFile(abs, "<p>no headings</p>");
    const r = await buildReport(abs, root);
    expect(r.title).toBe("no-title.html");
  });

  it("uses md type for .md and .markdown", async () => {
    const a = join(root, "a.md");
    const b = join(root, "b.markdown");
    await writeFile(a, "# A");
    await writeFile(b, "# B");
    expect((await buildReport(a, root)).type).toBe("md");
    expect((await buildReport(b, root)).type).toBe("md");
  });

  it("derives folder = '' for files at root", async () => {
    const abs = join(root, "x.md");
    await writeFile(abs, "# X");
    expect((await buildReport(abs, root)).folder).toBe("");
  });

  it("produces stable ids for the same relPath", async () => {
    const abs = join(root, "stable.html");
    await writeFile(abs, "<title>S</title>");
    const r1 = await buildReport(abs, root);
    const r2 = await buildReport(abs, root);
    expect(r1.id).toBe(r2.id);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm --workspace server run test -- indexer
```

Expected: FAIL with "Cannot find module '../src/indexer.js'".

- [ ] **Step 3: Commit failing tests**

```bash
git add server/test/indexer.test.js
git commit -m "test(server): indexer scan + buildReport expectations"
```

---

## Task 6: Indexer — scan + buildReport implementation

**Files:**
- Create: `server/src/indexer.js`

- [ ] **Step 1: Write the implementation (without watcher; watcher in next task)**

```js
import { readdir, stat, readFile } from "node:fs/promises";
import { join, relative, dirname, basename, sep, posix } from "node:path";
import { createHash } from "node:crypto";
import { parseHtmlTitle, parseMdTitle } from "./parseTitle.js";

const EXTS = new Set([".html", ".htm", ".md", ".markdown"]);
const TITLE_PARSE_LIMIT_BYTES = 16 * 1024;

function toPosix(p) {
  return p.split(sep).join(posix.sep);
}

function isReportFile(name) {
  if (name.startsWith(".")) return false;
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  return EXTS.has(name.slice(dot).toLowerCase());
}

export async function scanRoot(rootPath) {
  const out = [];
  await walk(rootPath, rootPath, out);
  return out;
}

async function walk(dir, rootPath, out) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(abs, rootPath, out);
    } else if (entry.isFile() && isReportFile(entry.name)) {
      try {
        out.push(await buildReport(abs, rootPath));
      } catch {
        // skip unreadable files
      }
    }
  }
}

export async function buildReport(absPath, rootPath) {
  const st = await stat(absPath);
  const relPosix = toPosix(relative(rootPath, absPath));
  const ext = absPath.slice(absPath.lastIndexOf(".")).toLowerCase();
  const type = ext === ".md" || ext === ".markdown" ? "md" : "html";
  const folderRaw = dirname(relPosix);
  const folder = folderRaw === "." ? "" : folderRaw;

  const head = await readHead(absPath, TITLE_PARSE_LIMIT_BYTES);
  const parsed =
    type === "html" ? parseHtmlTitle(head) : parseMdTitle(head);
  const title = parsed ?? basename(absPath);

  const id = createHash("sha1").update(relPosix).digest("hex").slice(0, 12);

  return {
    id,
    relPath: relPosix,
    absPath,
    title,
    type,
    folder,
    mtime: st.mtimeMs,
    sizeBytes: st.size,
  };
}

async function readHead(absPath, limit) {
  const buf = await readFile(absPath);
  return buf.slice(0, limit).toString("utf8");
}
```

- [ ] **Step 2: Run tests to verify they pass**

Run:

```bash
npm --workspace server run test -- indexer
```

Expected: all `scanRoot` and `buildReport` tests pass.

- [ ] **Step 3: Commit**

```bash
git add server/src/indexer.js
git commit -m "feat(server): scanRoot + buildReport"
```

---

## Task 7: Indexer — watcher + Index class

**Files:**
- Modify: `server/src/indexer.js`
- Modify: `server/test/indexer.test.js`

- [ ] **Step 1: Append watcher tests to `server/test/indexer.test.js`**

Append at the bottom of the existing file:

```js
import { createIndex } from "../src/indexer.js";

describe("createIndex", () => {
  it("loads initial reports and exposes list()/get()", async () => {
    await writeFile(join(root, "a.html"), "<title>A</title>");
    await writeFile(join(root, "b.md"), "# B");
    const idx = await createIndex(root, { watch: false });
    const list = idx.list();
    expect(list.map((r) => r.title).sort()).toEqual(["A", "B"]);
    expect(idx.get(list[0].id)).toBeDefined();
    await idx.close();
  });

  it("watcher picks up add/change/unlink within 1s", async () => {
    const idx = await createIndex(root, { watch: true });
    expect(idx.list()).toHaveLength(0);

    await writeFile(join(root, "added.html"), "<title>Added</title>");
    await waitUntil(() => idx.list().some((r) => r.relPath === "added.html"), 1500);
    expect(idx.list().find((r) => r.relPath === "added.html").title).toBe("Added");

    await writeFile(join(root, "added.html"), "<title>Edited</title>");
    await waitUntil(
      () => idx.list().find((r) => r.relPath === "added.html")?.title === "Edited",
      1500,
    );

    await rm(join(root, "added.html"));
    await waitUntil(() => idx.list().every((r) => r.relPath !== "added.html"), 1500);

    await idx.close();
  }, 10000);
});

async function waitUntil(predicate, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("waitUntil timed out");
}
```

- [ ] **Step 2: Run tests to confirm they fail**

Run:

```bash
npm --workspace server run test -- indexer
```

Expected: FAIL — `createIndex is not a function`.

- [ ] **Step 3: Add `createIndex` to `server/src/indexer.js`**

Append to the existing file:

```js
import chokidar from "chokidar";

export async function createIndex(rootPath, { watch = true } = {}) {
  const map = new Map();

  const initial = await scanRoot(rootPath);
  for (const r of initial) map.set(r.id, r);

  let watcher = null;
  if (watch) {
    watcher = chokidar.watch(rootPath, {
      ignoreInitial: true,
      followSymlinks: false,
      ignored: (p) => basename(p).startsWith("."),
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 30 },
    });

    const onUpsert = async (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      try {
        const r = await buildReport(absPath, rootPath);
        // remove any prior entry with same relPath in case of stale id
        for (const [id, prev] of map) {
          if (prev.relPath === r.relPath && id !== r.id) map.delete(id);
        }
        map.set(r.id, r);
      } catch {
        // file vanished mid-event; ignore
      }
    };

    const onUnlink = (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      const relPosix = toPosix(relative(rootPath, absPath));
      const id = createHash("sha1").update(relPosix).digest("hex").slice(0, 12);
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

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
npm --workspace server run test -- indexer
```

Expected: all indexer tests pass, including the watcher test.

- [ ] **Step 5: Commit**

```bash
git add server/src/indexer.js server/test/indexer.test.js
git commit -m "feat(server): createIndex with chokidar watcher"
```

---

## Task 8: API — failing tests

**Files:**
- Create: `server/test/api.test.js`

- [ ] **Step 1: Write the tests**

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm --workspace server run test -- api
```

Expected: FAIL — cannot import `../src/server.js`.

- [ ] **Step 3: Commit failing tests**

```bash
git add server/test/api.test.js
git commit -m "test(server): api routes expectations"
```

---

## Task 9: API + server factory implementation

**Files:**
- Create: `server/src/api.js`
- Create: `server/src/server.js`

- [ ] **Step 1: Write `server/src/api.js`**

```js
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
```

- [ ] **Step 2: Update indexer to expose rootPath**

In `server/src/indexer.js`, modify the `createIndex` return value:

```js
  return {
    rootPath,
    list() { ... },
    get(id) { ... },
    count() { ... },
    async close() { ... },
  };
```

(Add the `rootPath` field; keep all existing methods unchanged.)

- [ ] **Step 3: Write `server/src/server.js`**

```js
import express from "express";
import { createApiRouter } from "./api.js";

export function createApp({ indexer, webDist }) {
  const app = express();
  app.use(createApiRouter(indexer));
  if (webDist) {
    app.use(express.static(webDist));
    // SPA fallback: send index.html for non-API GETs
    app.get(/^\/(?!api\/|raw\/).*/, (req, res, next) => {
      res.sendFile("index.html", { root: webDist }, (err) => {
        if (err) next();
      });
    });
  }
  return app;
}
```

- [ ] **Step 4: Run all server tests**

Run:

```bash
npm --workspace server run test
```

Expected: all parseTitle, indexer, and api tests pass.

- [ ] **Step 5: Commit**

```bash
git add server/src/api.js server/src/server.js server/src/indexer.js
git commit -m "feat(server): express api + app factory"
```

---

## Task 10: CLI entry

**Files:**
- Create: `server/src/index.js`

- [ ] **Step 1: Write `server/src/index.js`**

```js
import { parseArgs } from "node:util";
import { stat } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createIndex } from "./indexer.js";
import { createApp } from "./server.js";

async function main() {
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

  const indexer = await createIndex(root, { watch: true });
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

  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, async () => {
      server.close();
      await indexer.close();
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Smoke test the CLI**

Run from repo root:

```bash
mkdir -p /tmp/rr-smoke && echo '<title>Hi</title>' > /tmp/rr-smoke/hi.html
npm --workspace server run start -- --root /tmp/rr-smoke --port 5174 &
SERVER_PID=$!
sleep 1
curl -s http://127.0.0.1:5174/api/health
echo
curl -s http://127.0.0.1:5174/api/reports
echo
kill $SERVER_PID
rm -rf /tmp/rr-smoke
```

Expected: `/api/health` returns `{"ok":true,"root":"/tmp/rr-smoke","count":1}`; `/api/reports` returns one report with title `"Hi"`.

- [ ] **Step 3: Commit**

```bash
git add server/src/index.js
git commit -m "feat(server): cli entry with --root and --port"
```

---

## Task 11: Web workspace scaffold (Vite + React + TS + Tailwind)

**Files:**
- Create: `web/package.json`
- Create: `web/vite.config.ts`
- Create: `web/tsconfig.json`
- Create: `web/tsconfig.node.json`
- Create: `web/index.html`
- Create: `web/tailwind.config.js`
- Create: `web/postcss.config.js`
- Create: `web/src/main.tsx`
- Create: `web/src/index.css`
- Create: `web/src/App.tsx` (placeholder)

- [ ] **Step 1: Write `web/package.json`**

```json
{
  "name": "@ai-report-reader/web",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-markdown": "^9.0.1",
    "rehype-highlight": "^7.0.0",
    "remark-gfm": "^4.0.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39",
    "tailwindcss": "^3.4.6",
    "typescript": "^5.5.3",
    "vite": "^5.3.4"
  }
}
```

- [ ] **Step 2: Write `web/vite.config.ts`**

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5174",
      "/raw": "http://127.0.0.1:5174",
    },
  },
  build: { outDir: "dist" },
});
```

- [ ] **Step 3: Write `web/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 4: Write `web/tsconfig.node.json`**

```json
{
  "compilerOptions": {
    "composite": true,
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 5: Write `web/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI Report Reader</title>
  </head>
  <body class="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 6: Write `web/tailwind.config.js`**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: { extend: {} },
  plugins: [],
};
```

- [ ] **Step 7: Write `web/postcss.config.js`**

```js
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

- [ ] **Step 8: Write `web/src/index.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* highlight.js theme — pulled from rehype-highlight peer */
@import "highlight.js/styles/github.css";
@media (prefers-color-scheme: dark) {
  @import "highlight.js/styles/github-dark.css";
}
```

- [ ] **Step 9: Write `web/src/main.tsx`**

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 10: Write placeholder `web/src/App.tsx`**

```tsx
export default function App() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">AI Report Reader</h1>
      <p>scaffold ready</p>
    </div>
  );
}
```

- [ ] **Step 11: Add `highlight.js` dep**

Edit `web/package.json` `dependencies`:

```json
"highlight.js": "^11.10.0",
```

- [ ] **Step 12: Install + build sanity check**

Run from repo root:

```bash
npm install
npm --workspace web run build
```

Expected: `web/dist/index.html` and `web/dist/assets/*` produced. No TS errors.

- [ ] **Step 13: Commit**

```bash
git add web/ package-lock.json
git commit -m "chore(web): vite + react + ts + tailwind scaffold"
```

---

## Task 12: Web — types + API client + useReports hook

**Files:**
- Create: `web/src/api.ts`
- Create: `web/src/hooks/useReports.ts`

- [ ] **Step 1: Write `web/src/api.ts`**

```ts
export type Report = {
  id: string;
  relPath: string;
  title: string;
  type: "html" | "md";
  folder: string;
  mtime: number;
  sizeBytes: number;
};

export async function fetchReports(): Promise<Report[]> {
  const res = await fetch("/api/reports");
  if (!res.ok) throw new Error(`GET /api/reports failed: ${res.status}`);
  return res.json();
}

export function rawUrl(id: string): string {
  return `/raw/${id}`;
}

export async function fetchRawText(id: string): Promise<string> {
  const res = await fetch(rawUrl(id));
  if (!res.ok) throw new Error(`GET ${rawUrl(id)} failed: ${res.status}`);
  return res.text();
}
```

- [ ] **Step 2: Write `web/src/hooks/useReports.ts`**

```ts
import { useCallback, useEffect, useState } from "react";
import { fetchReports, type Report } from "../api";

type State =
  | { status: "loading"; reports: Report[] }
  | { status: "ready"; reports: Report[] }
  | { status: "error"; reports: Report[]; error: string };

export function useReports() {
  const [state, setState] = useState<State>({ status: "loading", reports: [] });

  const load = useCallback(async () => {
    try {
      const reports = await fetchReports();
      setState({ status: "ready", reports });
    } catch (e) {
      setState((prev) => ({
        status: "error",
        reports: prev.reports,
        error: e instanceof Error ? e.message : String(e),
      }));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return {
    reports: state.reports,
    loading: state.status === "loading",
    error: state.status === "error" ? state.error : null,
    refetch: load,
  };
}
```

- [ ] **Step 3: Commit**

```bash
git add web/src/api.ts web/src/hooks/useReports.ts
git commit -m "feat(web): api client + useReports hook"
```

---

## Task 13: Web — list view (ReportList, ReportRow, time util)

**Files:**
- Create: `web/src/util/time.ts`
- Create: `web/src/components/ReportRow.tsx`
- Create: `web/src/components/ReportList.tsx`

- [ ] **Step 1: Write `web/src/util/time.ts`**

```ts
const UNITS: [number, string][] = [
  [60_000, "s"],
  [3_600_000, "m"],
  [86_400_000, "h"],
  [2_592_000_000, "d"],
  [31_536_000_000, "mo"],
];

export function relativeTime(mtime: number, now = Date.now()): string {
  const diff = now - mtime;
  if (diff < 60_000) return "just now";
  for (let i = 0; i < UNITS.length - 1; i++) {
    const [thisUnit, label] = UNITS[i];
    const [nextUnit] = UNITS[i + 1];
    if (diff < nextUnit) {
      const value = Math.floor(diff / thisUnit);
      return `${value}${label} ago`;
    }
  }
  const [yearUnit] = UNITS[UNITS.length - 1];
  return `${Math.floor(diff / yearUnit)}y ago`;
}
```

- [ ] **Step 2: Write `web/src/components/ReportRow.tsx`**

```tsx
import type { Report } from "../api";
import { relativeTime } from "../util/time";

type Props = {
  report: Report;
  onSelect: (id: string) => void;
};

export function ReportRow({ report, onSelect }: Props) {
  return (
    <button
      onClick={() => onSelect(report.id)}
      className="grid w-full grid-cols-[auto_1fr_auto_auto] items-center gap-3 border-b border-slate-200 px-3 py-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
    >
      <span
        className={
          "rounded px-1.5 py-0.5 text-xs font-medium uppercase " +
          (report.type === "html"
            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200"
            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200")
        }
      >
        {report.type}
      </span>
      <span className="truncate font-medium">{report.title}</span>
      <span className="truncate text-sm text-slate-500 dark:text-slate-400">
        {report.folder || "/"}
      </span>
      <span className="text-sm text-slate-500 dark:text-slate-400">
        {relativeTime(report.mtime)}
      </span>
    </button>
  );
}
```

- [ ] **Step 3: Write `web/src/components/ReportList.tsx`**

```tsx
import { useEffect, useMemo, useState } from "react";
import type { Report } from "../api";
import { ReportRow } from "./ReportRow";

type SortKey = "mtime" | "title" | "folder";
type TypeFilter = "all" | "html" | "md";

type Props = {
  reports: Report[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelect: (id: string) => void;
};

export function ReportList({ reports, loading, error, onRefresh, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("mtime");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [folderFilter, setFolderFilter] = useState<Set<string>>(new Set());

  // debounce search 150ms
  useDebouncedEffect(() => setDebouncedSearch(search), [search], 150);

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const r of reports) set.add(r.folder);
    return [...set].sort();
  }, [reports]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let rows = reports;
    if (q) {
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.relPath.toLowerCase().includes(q),
      );
    }
    if (typeFilter !== "all") {
      rows = rows.filter((r) => r.type === typeFilter);
    }
    if (folderFilter.size > 0) {
      rows = rows.filter((r) => folderFilter.has(r.folder));
    }
    rows = [...rows];
    if (sort === "mtime") rows.sort((a, b) => b.mtime - a.mtime);
    else if (sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "folder") rows.sort((a, b) => a.folder.localeCompare(b.folder));
    return rows;
  }, [reports, debouncedSearch, typeFilter, folderFilter, sort]);

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or path…"
          className="min-w-[14rem] flex-1 rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All types</option>
          <option value="html">HTML</option>
          <option value="md">MD</option>
        </select>
        <FolderFilter folders={folders} value={folderFilter} onChange={setFolderFilter} />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="mtime">Sort: modified</option>
          <option value="title">Sort: title</option>
          <option value="folder">Sort: folder</option>
        </select>
        <button
          onClick={onRefresh}
          className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Refresh
        </button>
        <span className="ml-auto text-sm text-slate-500 dark:text-slate-400">
          {filtered.length} / {reports.length}
        </span>
      </div>

      {loading && reports.length === 0 ? (
        <div className="p-6 text-slate-500">Loading…</div>
      ) : error ? (
        <div className="p-6 text-red-600">Error: {error}</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-slate-500">No reports match.</div>
      ) : (
        <div>
          {filtered.map((r) => (
            <ReportRow key={r.id} report={r} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}

function FolderFilter({
  folders,
  value,
  onChange,
}: {
  folders: string[];
  value: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  if (folders.length <= 1) return null;
  return (
    <details className="relative">
      <summary className="cursor-pointer rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-700">
        Folders ({value.size || "all"})
      </summary>
      <div className="absolute z-10 mt-1 max-h-64 w-64 overflow-auto rounded border border-slate-300 bg-white p-2 shadow dark:border-slate-700 dark:bg-slate-800">
        {folders.map((f) => (
          <label key={f} className="flex items-center gap-2 px-1 py-0.5 text-sm">
            <input
              type="checkbox"
              checked={value.has(f)}
              onChange={(e) => {
                const next = new Set(value);
                if (e.target.checked) next.add(f);
                else next.delete(f);
                onChange(next);
              }}
            />
            <span className="truncate">{f || "/"}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

function useDebouncedEffect(fn: () => void, deps: unknown[], delay: number) {
  useEffect(() => {
    const t = setTimeout(fn, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
```

- [ ] **Step 4: Build to confirm types check**

Run from repo root:

```bash
npm --workspace web run build
```

Expected: build succeeds, no TS errors.

- [ ] **Step 5: Commit**

```bash
git add web/src/util/time.ts web/src/components/ReportRow.tsx web/src/components/ReportList.tsx
git commit -m "feat(web): list view with search, filters, sort"
```

---

## Task 14: Web — detail view (HtmlViewer, MarkdownViewer, DetailView)

**Files:**
- Create: `web/src/components/HtmlViewer.tsx`
- Create: `web/src/components/MarkdownViewer.tsx`
- Create: `web/src/components/DetailView.tsx`

- [ ] **Step 1: Write `web/src/components/HtmlViewer.tsx`**

```tsx
import { rawUrl } from "../api";

export function HtmlViewer({ id }: { id: string }) {
  return (
    <iframe
      src={rawUrl(id)}
      title="report"
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      className="h-full w-full border-0"
    />
  );
}
```

- [ ] **Step 2: Write `web/src/components/MarkdownViewer.tsx`**

```tsx
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { fetchRawText } from "../api";

export function MarkdownViewer({ id }: { id: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(null);
    setError(null);
    fetchRawText(id).then(setText, (e) => setError(String(e)));
  }, [id]);

  if (error) return <div className="p-6 text-red-600">Failed to load: {error}</div>;
  if (text === null) return <div className="p-6 text-slate-500">Loading…</div>;

  return (
    <div className="prose prose-slate mx-auto max-w-3xl p-6 dark:prose-invert">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
```

- [ ] **Step 3: Write `web/src/components/DetailView.tsx`**

```tsx
import { useEffect, useState } from "react";
import type { Report } from "../api";
import { rawUrl } from "../api";
import { HtmlViewer } from "./HtmlViewer";
import { MarkdownViewer } from "./MarkdownViewer";

type Props = {
  report: Report;
  onBack: () => void;
};

export function DetailView({ report, onBack }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  return (
    <div className="flex h-screen flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
        <button
          onClick={onBack}
          className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          ← Back
        </button>
        <h2 className="truncate text-lg font-medium">{report.title}</h2>
        <span className="ml-2 truncate text-sm text-slate-500 dark:text-slate-400">
          {report.relPath}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(report.relPath);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {copied ? "Copied" : "Copy path"}
          </button>
          <a
            href={rawUrl(report.id)}
            target="_blank"
            rel="noreferrer"
            className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Open in new tab
          </a>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {report.type === "html" ? (
          <HtmlViewer id={report.id} />
        ) : (
          <MarkdownViewer id={report.id} />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Add tailwind typography plugin for prose styling**

Edit `web/package.json` `devDependencies`:

```json
"@tailwindcss/typography": "^0.5.13",
```

Edit `web/tailwind.config.js`:

```js
/** @type {import('tailwindcss').Config} */
import typography from "@tailwindcss/typography";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: { extend: {} },
  plugins: [typography],
};
```

Run:

```bash
npm install
```

- [ ] **Step 5: Build to confirm types check**

Run from repo root:

```bash
npm --workspace web run build
```

Expected: build succeeds, no TS errors.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/HtmlViewer.tsx web/src/components/MarkdownViewer.tsx web/src/components/DetailView.tsx web/package.json web/tailwind.config.js package-lock.json
git commit -m "feat(web): detail view with html iframe + md renderer"
```

---

## Task 15: Web — wire App.tsx

**Files:**
- Modify: `web/src/App.tsx` (replace the placeholder)

- [ ] **Step 1: Replace `web/src/App.tsx`**

```tsx
import { useEffect, useState } from "react";
import { useReports } from "./hooks/useReports";
import { ReportList } from "./components/ReportList";
import { DetailView } from "./components/DetailView";

export default function App() {
  const { reports, loading, error, refetch } = useReports();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = selectedId ? reports.find((r) => r.id === selectedId) : null;

  // If the selected file disappeared (e.g., deleted on disk and watcher updated
  // the list), drop the selection on the next render.
  useEffect(() => {
    if (selectedId && !loading && !reports.some((r) => r.id === selectedId)) {
      setSelectedId(null);
    }
  }, [selectedId, reports, loading]);

  if (selected) {
    return <DetailView report={selected} onBack={() => setSelectedId(null)} />;
  }

  return (
    <div className="min-h-screen">
      <ReportList
        reports={reports}
        loading={loading}
        error={error}
        onRefresh={refetch}
        onSelect={setSelectedId}
      />
    </div>
  );
}
```

- [ ] **Step 2: End-to-end smoke test (web build + server)**

Run from repo root:

```bash
npm --workspace web run build
mkdir -p /tmp/rr-e2e/sub
cat > /tmp/rr-e2e/hello.html <<'EOF'
<!doctype html>
<title>Hello</title>
<h1>Hello world</h1>
<p>From an HTML report.</p>
EOF
cat > /tmp/rr-e2e/sub/notes.md <<'EOF'
# Notes

- one
- two
EOF
npm --workspace server run start -- --root /tmp/rr-e2e --port 5174 &
SERVER_PID=$!
sleep 1
echo "--- /api/health ---"
curl -s http://127.0.0.1:5174/api/health
echo
echo "--- /api/reports ---"
curl -s http://127.0.0.1:5174/api/reports
echo
echo "--- / (index.html served) ---"
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:5174/
kill $SERVER_PID
rm -rf /tmp/rr-e2e
```

Expected: health shows count=2, reports lists both, `/` returns `200`.

- [ ] **Step 3: Commit**

```bash
git add web/src/App.tsx
git commit -m "feat(web): wire list <-> detail toggle"
```

---

## Task 16: README polish + final test pass

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace `README.md`**

```markdown
# AI Report Reader

A small local web service to list, search, and view AI-generated HTML and
markdown reports from a single root directory tree.

## Quick start

```bash
npm install
npm run build
npm start -- --root /path/to/reports
# then open http://localhost:5174
```

Optional: `--port 5180`.

## Development

Two terminals:

```bash
# terminal 1: backend, hot-reloads on file changes
npm run dev:server -- --root /path/to/reports

# terminal 2: vite dev server with HMR; proxies /api and /raw to the backend
npm run dev:web
# open http://localhost:5173
```

## Tests

```bash
npm test
```

## Notes

- Bound to `127.0.0.1`. Not safe to expose on a network.
- HTML reports render in an iframe with `allow-scripts allow-same-origin
  allow-forms allow-popups` — embedded scripts and charts will run.
- Recursively scans the root for `.html`, `.htm`, `.md`, `.markdown`.
  Ignores dotfiles and dotdirs.
- The collection is held in memory; designed for ≤200 reports.
- File changes (add/edit/delete) are picked up by chokidar within ~1s.
```

- [ ] **Step 2: Run the full test suite**

Run from repo root:

```bash
npm test
```

Expected: all server tests pass.

- [ ] **Step 3: Build the web bundle**

Run from repo root:

```bash
npm --workspace web run build
```

Expected: clean build.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: README usage + dev guide"
```

---

## Self-review notes

Spec coverage check:
- Indexer + scan + chokidar watcher → Tasks 5–7
- Title parsing (HTML/MD with fallbacks, 16 KB cap) → Tasks 3–4 + Task 6 read limit
- API routes (`/api/reports`, `/api/reports/:id`, `/raw/:id`, `/api/health`) → Tasks 8–9
- `absPath` never sent to client → Task 9 `publicReport`, asserted in Task 8 tests
- CLI entry with `--root`, `--port`, validation, 127.0.0.1 bind → Task 10
- React SPA list view (search debounced, filters, sort, count) → Task 13
- Detail view (HTML iframe with full perms, MD with GFM + highlight, copy path, open in new tab, Esc to back) → Task 14
- App toggle list ⇄ detail via `useState` → Task 15
- Project structure matches spec (server/src/, web/src/, server/test/) → file map at top
- Edge cases: 404 on missing file (Task 8), id stable across rebuilds (Task 5), dotfiles ignored (Tasks 5/7), follow-symlinks off (Task 7), title parse cap (Task 6)

Type/name consistency:
- `Report` shape identical in spec, server (`api.js` strips `absPath`), web (`api.ts`).
- `id` is `sha1(relPath).slice(0,12)` everywhere.
- `type` values `"html" | "md"` everywhere.
- `folder` is `""` for root-level files everywhere.
