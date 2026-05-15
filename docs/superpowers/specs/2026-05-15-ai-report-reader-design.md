# AI Report Reader — Design

**Date:** 2026-05-15
**Status:** Approved (pre-implementation)

## Goal

A small local web service that lists, searches, and displays AI-generated
reports from a single root directory tree. Most reports are HTML; some are
markdown. Read-only. Personal use, runs on `127.0.0.1`.

## Constraints

- Single user, local machine, no network exposure.
- Report collection is small (<200) and grows slowly.
- HTML reports may include scripts/charts the user wants to interact with.
- Reports are organized in nested subfolders under one root.

## Architecture

```
CLI: node server.js --root /path/to/reports [--port N]
              │
       ┌──────┴──────┐
       │   Express   │
       │   • API     │
       │   • static  │
       │   • /raw/*  │
       │             │
       │  ┌───────┐  │     chokidar
       │  │ Index │◀─┼──── (add/change/unlink)
       │  └───────┘  │
       └──────┬──────┘
              │
       ┌──────┴──────┐
       │  React SPA  │
       │  (Vite, TS) │
       └─────────────┘
```

Three pieces in one repo:

1. **Express backend** — boots, scans the root, starts chokidar, serves
   the JSON API, the built SPA, and raw report files.
2. **React SPA** — built with Vite + TypeScript, output served by Express
   at `/`.
3. **Indexer module** — scans the root, parses titles, maintains the
   in-memory `Map<id, Report>` and reacts to chokidar events.

In dev: Vite dev server + Express run side-by-side. In normal use: a single
`npm start` runs Express against the built bundle.

## Backend

### Indexer (`server/indexer.js`)

On boot, walk root recursively and build `Map<id, Report>`. For each file
matching `.html`, `.htm`, `.md`, `.markdown`:

- HTML → parse with `node-html-parser`, extract `<title>`. Fall back to
  first `<h1>`. Fall back to filename.
- Markdown → read first `# heading` line. Fall back to filename.
- Capture: `id`, `relPath`, `absPath`, `title`, `mtime`, `type`, `folder`,
  `sizeBytes`.
- Title parsing reads at most the first 16 KB to bound work on huge files.

Watcher: `chokidar.watch(root, { ignoreInitial: true, followSymlinks: false })`.

- `add` and `change` re-parse one file and upsert into the map.
- `unlink` removes from the map.
- Hidden files / dotfiles ignored.
- Non-report extensions ignored at scan and on watcher events.

### API (`server/api.js`)

| Route | Returns |
|---|---|
| `GET /api/reports` | Full list of reports as JSON, sorted by `mtime` desc. Client filters/searches in-memory. |
| `GET /api/reports/:id` | One report's metadata, or 404. |
| `GET /raw/:id` | Streams the raw file with appropriate Content-Type, or 404. |
| `GET /api/health` | `{ ok: true, root, count }`. |

`absPath` is server-only and never sent to the client.

### Server boot (`server/index.js`)

- Parse CLI flags. `--root` required. `--port` defaults to `5174`.
- Validate root exists and is a directory; exit with a clear error if not.
- Start indexer, then Express. Bind to `127.0.0.1` only.
- Log: `Watching <root> (<N> reports). Open http://localhost:<port>`.

## Frontend

**Stack:** React + Vite + TypeScript + Tailwind CSS.

No router library. A single `useState` for "selected report id" toggles
between the list view and the detail view.

### List view (default)

- Top bar: search input (debounced 150 ms), report count, folder filter
  (multi-select dropdown), type filter (HTML / MD / All).
- Body: a list/table sorted by modified date desc. Column headers re-sort
  by title / folder / mtime.
- Each row: `[type badge] Title · folder/subpath · relative mtime`.
- Search matches `title` and `relPath` (case-insensitive substring),
  client-side.
- Empty state: "No reports match." Initial load: "Loading…".

### Detail view

- Header: title, back button, "Open in new tab" link to `/raw/:id`,
  copy-path button.
- Body:
  - HTML report → `<iframe src="/raw/:id"
    sandbox="allow-scripts allow-same-origin allow-forms allow-popups">`,
    full viewport.
  - MD report → fetch raw text, render with `react-markdown` + `remark-gfm`,
    code blocks via `rehype-highlight`.

### State

A single `useReports()` hook fetches `/api/reports` once on mount and
exposes `{ reports, refetch, loading, error }`. A "Refresh" button calls
`refetch` as a safety net; chokidar will normally beat the user to it.

Dark mode follows system preference.

## Data model

```ts
type Report = {
  id: string;          // sha1(relPath).slice(0, 12) — stable, URL-safe
  relPath: string;     // "research/2026-05/openai-o4-eval.html"
  absPath: string;     // server-side only
  title: string;       // parsed or filename fallback
  type: "html" | "md";
  folder: string;      // immediate parent dir relative to root, "" for root-level
  mtime: number;       // ms since epoch
  sizeBytes: number;
};
```

Client receives every field except `absPath`.

## Edge cases

- File deleted between list and click → `/raw/:id` returns 404; detail
  view shows "Report no longer exists" with a back button.
- Title parsing fails → fall back to filename.
- File renamed → chokidar fires `unlink` + `add`; old id disappears, new
  id appears. No rename tracking — id is path-derived.
- Symlinks → `followSymlinks: false`, so loops can't happen.
- Non-report files → ignored.
- Very large files (>10 MB) → still listed and served (iframe streams);
  title parsing only reads the first 16 KB.
- Path traversal → `/raw/:id` resolves through the in-memory map only;
  user-supplied paths are never accepted.

## Project structure

```
ai-report-reader/
├── package.json              # workspaces: server + web
├── README.md
├── server/
│   ├── index.js              # CLI entry, boots Express
│   ├── api.js                # routes
│   ├── indexer.js            # scan + chokidar + Map
│   └── parseTitle.js         # html/md title extraction (pure)
├── web/                      # Vite + React + TS
│   ├── index.html
│   ├── vite.config.ts
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── hooks/useReports.ts
│   │   └── components/
│   │       ├── ReportList.tsx
│   │       ├── ReportRow.tsx
│   │       ├── DetailView.tsx
│   │       ├── HtmlViewer.tsx
│   │       └── MarkdownViewer.tsx
└── tests/
    ├── parseTitle.test.js
    └── indexer.test.js
```

## Out of scope (v1)

Explicitly deferred:

- Authentication, multi-user, network exposure.
- Tags, favorites, notes, ratings.
- Full-text search inside report bodies.
- Persistent on-disk index / SQLite.
- Editing or uploading reports through the UI.
- Deep-linkable URLs / router (use `useState` for now).

## Success criteria

- `node server.js --root <dir>` boots in under 2 s for ≤200 reports.
- Adding, modifying, or deleting a report file is reflected in the list
  within ~1 s without a manual refresh.
- Search returns results instantly (<50 ms) at this scale.
- HTML reports render with their original layout and any embedded
  interactivity intact.
- Markdown reports render with GFM tables, checkboxes, and syntax-
  highlighted code blocks.
