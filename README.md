# AI Report Reader

A small local web service to list, search, and view AI-generated HTML and
markdown reports from a single root directory tree.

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
