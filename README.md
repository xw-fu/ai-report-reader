# AI Report Reader

A small local web service to list, search, and view AI-generated HTML and
markdown reports from a single root directory tree.

Available as a command-line tool or native macOS application.

## Prerequisites

- **Node.js** ≥ 18 (the project uses npm workspaces and native modules that
  require a modern Node).
- **Rust** (stable) — required only for building the macOS app via Tauri.
  Install with [rustup](https://rustup.rs):
  ```bash
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
  source "$HOME/.cargo/env"
  ```
- **Xcode Command Line Tools** — required for native compilation on macOS:
  ```bash
  xcode-select --install
  ```

The command-line tool only needs Node.js. The Tauri-based macOS app needs all
three.

## macOS Application

The AI Report Reader is packaged as a native macOS app built with Tauri.

### Quick start

```bash
npm install
npm run tauri:build
# Find the .dmg installer in src-tauri/target/release/bundle/dmg/
```

Or run in development mode:

```bash
npm install
npm run tauri:dev
```

The app bundles the backend server and launches it automatically. On first run,
select your reports root directory through the file picker in the Settings.

## Command-line Tool

For server-only mode:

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

### Tauri App Development

```bash
npm install
npm run tauri:dev
```

The Tauri CLI will start the frontend Vite dev server and the backend server
together, with the app window opening automatically.

### Web-only Development (no Tauri)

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

### General

- Bound to `127.0.0.1`. Not safe to expose on a network.
- HTML reports render in an iframe with `allow-scripts allow-same-origin
  allow-forms allow-popups` — embedded scripts and charts will run.
- Recursively scans the root for `.html`, `.htm`, `.md`, `.markdown`.
  Ignores dotfiles and dotdirs.
- The collection is held in memory; designed for ≤200 reports.
- File changes (add/edit/delete) are picked up by chokidar within ~1s.

### macOS App

- The app bundles the entire backend server and launches it as a sidecar process.
- The bundled server is a standalone binary; no Node.js required to run the app.
- Application data (current root directory, window state) is persisted.
- The app uses the system file picker for selecting directories.
