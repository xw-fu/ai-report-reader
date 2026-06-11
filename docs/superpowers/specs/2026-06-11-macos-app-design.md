# macOS Application Design

**Date:** 2026-06-11  
**Status:** Approved  
**Goal:** Package the AI Report Reader as a standalone macOS application for distribution to non-technical users

## Overview

Transform the existing Node.js/React web application into a native macOS app using Tauri. Users will download a DMG file, drag to Applications, and launch like any Mac app—no Node.js installation or terminal commands required.

## Requirements

**Distribution:**
- Standalone .app bundle that works on macOS without dependencies
- DMG installer with drag-to-Applications experience
- No code signing initially (users see standard "unidentified developer" warning)

**User Experience:**
- Native macOS window with standard controls
- Window close hides app but keeps it running in dock
- Server runs as long as app is open (even when window is hidden)
- Quit from dock or menu fully stops server and exits app

**Technical:**
- Reuse 100% of existing React frontend code
- Reuse 100% of existing Node.js server code
- Use Tauri with sidecar pattern (bundle Node.js server as separate process)
- Store config in `~/Library/Application Support/AI Report Reader/`

## Architecture

### Components

1. **Tauri Shell (Rust)** — Native macOS wrapper
   - Manages application window and lifecycle
   - Spawns and monitors Node.js server process
   - Handles macOS-specific features (menu bar, dock, dialogs)

2. **Node.js Server (Sidecar)** — Existing Express backend
   - Bundled as standalone binary with Node runtime
   - Runs on `localhost:5174` (fixed port)
   - Managed by Tauri (started on launch, killed on quit)

3. **React Frontend** — Existing web UI
   - Built static assets loaded into Tauri's WebView
   - Communicates with server via existing HTTP API
   - Zero code changes required

### Data Flow

```
User launches app
    ↓
Tauri starts Node.js server sidecar (port 5174)
    ↓
Health check: wait for server ready
    ↓
Load React app in WebView
    ↓
React makes HTTP requests to localhost:5174/api/*
    ↓
Server watches source paths, responds to API
    ↓
User closes window → hide window, server keeps running
    ↓
User quits app → SIGTERM to server, exit
```

## Project Structure

```
ai-report-reader/
├── server/              # Existing - no changes
├── web/                 # Existing - no changes
├── src-tauri/           # New Tauri app
│   ├── Cargo.toml       # Rust dependencies
│   ├── tauri.conf.json  # App configuration
│   ├── build.rs         # Build script
│   ├── src/
│   │   └── main.rs      # Window + server lifecycle
│   ├── icons/           # macOS .icns icons
│   └── Info.plist       # macOS metadata
├── package.json         # Add tauri scripts
└── README.md            # Update with build steps
```

## Server Lifecycle

### Bundling as Sidecar

- Use `@vercel/ncc` or `pkg`/`nexe` to create standalone Node binary
- Bundle includes:
  - Node.js runtime
  - Server code (`server/src/`)
  - All dependencies from `server/node_modules/`
- Configure in `tauri.conf.json` sidecar section
- Binary placed in app bundle at build time

### Process Management

**On app launch:**
1. Spawn server sidecar process on port 5174
2. Poll `http://localhost:5174/api/health` until responds (max 10s)
3. If timeout, show error dialog with log location
4. Once healthy, show app window

**During runtime:**
- Server runs independently as child process
- If server crashes: attempt one auto-restart
- If second crash: show error dialog, offer to view logs

**On window close:**
- Hide window (don't terminate server)
- App remains in dock
- Server continues running

**On app quit:**
1. Send SIGTERM to server process
2. Wait up to 5 seconds for graceful shutdown
3. If still running, send SIGKILL
4. Exit app

### Port Handling

- Fixed port: 5174 (matches current default)
- If port in use: show error dialog "Another instance may be running"
- No dynamic port assignment (simplifies config)

## Configuration and Storage

### File Locations

**macOS standard locations:**
- Config: `~/Library/Application Support/AI Report Reader/config.json`
- Logs: `~/Library/Logs/AI Report Reader/server.log`
- Preferences: `~/Library/Preferences/com.ai-report-reader.plist` (window state, auto-managed by Tauri)

### Config Schema

```json
{
  "sources": [
    {
      "id": "uuid",
      "name": "Display Name",
      "path": "/absolute/path/to/reports"
    }
  ]
}
```

Same schema as current server implementation. Settings page continues using existing `/api/sources/*` endpoints.

### Migration from Standalone Server

**First launch check:**
1. Look for existing config in `~/.ai-report-reader/` or old locations
2. If found, show dialog: "Import sources from previous installation?"
3. If yes: copy source paths to new config location
4. Create `~/Library/Application Support/AI Report Reader/config.json`

### Persistence

- Source paths: persisted in config.json
- Window size/position: auto-saved by Tauri to preferences
- Settings survive app restarts

## Window and UI Behavior

### Window Configuration

- **Default size:** 1200x800 pixels
- **Minimum size:** 800x600 pixels
- **Title:** "AI Report Reader"
- **Resizable:** Yes
- **Position/size:** Saved and restored automatically

### Window Controls

- **Close (red):** Hide window, keep app running in dock
- **Minimize (yellow):** Standard minimize to dock
- **Zoom (green):** macOS fullscreen mode

### Dock Behavior

- App stays in dock when window hidden
- Click dock icon: show/focus window
- Right-click dock menu:
  - "Show Window"
  - Separator
  - "Quit AI Report Reader"

### Menu Bar

**AI Report Reader**
- About AI Report Reader
- Separator
- Preferences... (opens Settings page in app)
- Separator
- Hide AI Report Reader
- Quit AI Report Reader

**File**
- (Empty for now, or remove)

**Edit**
- Cut, Copy, Paste, Select All (standard text editing)

**Window**
- Minimize
- Zoom
- Separator
- Bring All to Front

### Loading State

- Show loading indicator while waiting for server startup
- Display: "Starting server..." or simple spinner
- Once server health check passes, load React app
- Total startup time expected: 1-3 seconds

## Build and Distribution

### Prerequisites

**Development environment:**
- Rust toolchain (install via https://rustup.rs)
- Xcode Command Line Tools
- Node.js 18+ (for development)

### Build Process

**1. Install Tauri CLI:**
```bash
npm install --save-dev @tauri-apps/cli
```

**2. Build frontend:**
```bash
npm run build  # Builds web/dist/
```

**3. Bundle server sidecar:**
- Create standalone Node binary with `pkg` or `nexe`
- Output: `server-macos-arm64` (for Apple Silicon)
- Place in `src-tauri/binaries/`

**4. Build Tauri app:**
```bash
npm run tauri:build
```

**Output:**
- `.app` bundle: `src-tauri/target/release/bundle/macos/AI Report Reader.app`
- DMG installer: `src-tauri/target/release/bundle/dmg/AI Report Reader_0.1.0_aarch64.dmg`

### NPM Scripts

Add to root `package.json`:
```json
{
  "scripts": {
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "npm run build && tauri build"
  }
}
```

### Development Workflow

**Run in dev mode:**
```bash
npm run tauri:dev
```
- Opens Tauri window
- Frontend has hot-reload (Vite HMR)
- Backend restarts on file changes (node --watch)

**Build for distribution:**
```bash
npm run tauri:build
```
- Creates production DMG
- App bundle is self-contained

### Distribution

**Unsigned DMG:**
- Upload to GitHub releases or file sharing
- Users download DMG
- Drag to Applications folder
- First launch: Right-click → Open (bypass Gatekeeper)
- Subsequent launches: normal double-click

**Future: Code signing (requires $99/year Apple Developer account):**
- Sign app bundle with Developer ID
- Notarize with Apple
- Users can launch directly without right-click

## Error Handling

### Server Startup Failures

**Server binary missing:**
- Error: "Installation corrupted. Please reinstall the app."
- Action: Show dialog, quit app

**Port 5174 in use:**
- Error: "Port conflict detected. Another instance may be running."
- Action: Show dialog with "Close other instances and try again", quit app

**Server crashes during startup:**
- Retry once automatically
- If second failure: show error with log location, quit app

### Runtime Errors

**Server becomes unresponsive:**
- Detect: health check fails after initial success
- UI: Show overlay "Connection lost" with Retry button
- Action: Attempt to restart server process

**Invalid source paths:**
- Server validates paths (existing logic)
- UI shows errors from API responses
- No special handling needed

### File System Permissions

**Source paths inaccessible:**
- macOS sandbox: Tauri needs file system entitlements
- Add to `tauri.conf.json`: full disk access or user-selected folders
- If path unreadable: server logs warning, reports list empty

**Config directory creation fails:**
- Rare: `~/Library/Application Support/` should always exist
- Fallback: show error, quit app

## Testing

### Automated Tests

**Existing tests (unchanged):**
- Server unit tests: `npm --workspace server run test`
- Web unit tests: `npm --workspace web run test`

**New Tauri tests:**
- Process lifecycle (start/stop server)
- Health check logic
- Error handling (port conflict, server crash)

### Manual Testing Checklist

**Installation:**
- [ ] DMG opens, shows drag-to-Applications
- [ ] App copies to Applications folder
- [ ] First launch: right-click → Open bypasses Gatekeeper
- [ ] Creates config directory on first run

**Basic functionality:**
- [ ] App window opens, shows React UI
- [ ] Server starts, health check passes
- [ ] Settings page loads, can add/edit/delete sources
- [ ] Reports list loads from configured sources
- [ ] HTML reports render in iframe
- [ ] Markdown reports render correctly

**File watching:**
- [ ] Add new report to source directory → appears in list within ~1s
- [ ] Modify report → changes reflected
- [ ] Delete report → removed from list

**Window behavior:**
- [ ] Close button → window hides, app in dock, server running
- [ ] Click dock icon → window reappears
- [ ] Minimize → standard minimize behavior
- [ ] Window size/position persists across launches

**App lifecycle:**
- [ ] Quit from menu → server stops, app exits completely
- [ ] Quit from dock → server stops, app exits
- [ ] Force quit (Cmd+Opt+Esc) → server process killed

**Error scenarios:**
- [ ] Launch second instance → port conflict error
- [ ] Kill server process manually → connection lost overlay
- [ ] Remove source path while running → handles gracefully
- [ ] Corrupt config.json → shows error or recreates

**Clean install test:**
- [ ] Test on fresh macOS install (or VM)
- [ ] Verify no missing dependencies
- [ ] Check app bundle is self-contained

## Out of Scope (Future Enhancements)

These features are deferred to future iterations:

- **Auto-update:** Tauri supports this, but requires update server
- **Code signing:** Requires Apple Developer account ($99/year)
- **Menu bar mode:** Compact UI in menu bar instead of window
- **Multiple windows:** One window per source set
- **Export reports:** Save/share individual reports
- **Dark mode:** If not already in web UI
- **Windows/Linux builds:** Focus on macOS first

## Implementation Notes

### Tauri Configuration

Key settings in `tauri.conf.json`:

```json
{
  "build": {
    "beforeBuildCommand": "npm run build",
    "beforeDevCommand": "npm run dev:web",
    "devPath": "http://localhost:5173",
    "distDir": "../web/dist"
  },
  "package": {
    "productName": "AI Report Reader",
    "version": "0.1.0"
  },
  "tauri": {
    "bundle": {
      "identifier": "com.ai-report-reader",
      "macOS": {
        "minimumSystemVersion": "10.15"
      }
    },
    "allowlist": {
      "fs": {
        "scope": ["$APPLOCALDATA/*", "$HOME/**"]
      }
    },
    "windows": [
      {
        "title": "AI Report Reader",
        "width": 1200,
        "height": 800,
        "minWidth": 800,
        "minHeight": 600,
        "resizable": true
      }
    ]
  }
}
```

### Server Sidecar Configuration

In `tauri.conf.json`:

```json
{
  "tauri": {
    "bundle": {
      "externalBin": ["binaries/server-macos-arm64"]
    }
  }
}
```

In `main.rs`, spawn sidecar:

```rust
use tauri::api::process::{Command, CommandEvent};

let (mut rx, _child) = Command::new_sidecar("server-macos-arm64")
    .expect("failed to create server sidecar")
    .spawn()
    .expect("failed to spawn server");
```

### File System Permissions

macOS sandboxing requires explicit entitlements. In `Info.plist`:

```xml
<key>com.apple.security.files.user-selected.read-write</key>
<true/>
```

This allows reading user-selected directories (source paths).

## Success Criteria

The macOS app is complete when:

1. ✅ DMG installer builds successfully
2. ✅ App launches on clean macOS system without Node.js installed
3. ✅ Server starts automatically, health check passes
4. ✅ All existing web UI features work identically
5. ✅ Settings page can manage source paths
6. ✅ File watching updates reports in real-time
7. ✅ Window close hides app, quit stops server
8. ✅ Config persists across app restarts
9. ✅ Manual testing checklist passes
10. ✅ Distribution to non-technical user successful (can install and use)

## Risks and Mitigations

**Risk: Node.js bundling complexity**
- Mitigation: Use proven tools (`pkg`, `nexe`), test early

**Risk: macOS Gatekeeper blocks unsigned app**
- Mitigation: Document right-click → Open workaround, plan for signing later

**Risk: File watching breaks in sandboxed environment**
- Mitigation: Configure proper entitlements, test thoroughly

**Risk: Port conflicts if user runs standalone server**
- Mitigation: Clear error message, document single-instance usage

**Risk: Large app bundle size**
- Mitigation: Tauri + Node.js ~60-80MB is acceptable for this use case
