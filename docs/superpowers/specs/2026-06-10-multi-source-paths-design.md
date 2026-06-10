# Multi-Source Paths Design

**Date**: 2026-06-10  
**Status**: Approved  

## Overview

Add the ability for users to configure multiple source paths through a settings UI instead of requiring a single `--root` path at server startup. Each source can be labeled, managed independently, and filtered in the UI.

## Requirements

- Users can add/remove source paths dynamically via settings page
- Source paths persist across server restarts in a config file
- Each source appears as a separate section with its own browsable reports
- UI provides a source selector to filter views (All/Pinned/Recent/Folders) by source
- Remove `--root` CLI argument - all paths come from config file only

## Configuration & Data Model

### Config File

**Location**: `~/.ai-report-reader/config.json`

**Structure**:
```json
{
  "sources": [
    {
      "id": "abc123",
      "label": "Work Reports",
      "path": "/Users/ryan/work/reports",
      "watch": true
    },
    {
      "id": "def456",
      "label": "Personal AI Output",
      "path": "/Users/ryan/personal/ai-reports",
      "watch": true
    }
  ]
}
```

**Fields**:
- `id`: unique identifier (12-char hex, generated server-side)
- `label`: user-provided name for the source
- `path`: absolute path to the directory
- `watch`: boolean flag to enable/disable file watching (default: true)

### Server State Changes

Replace the single `indexer` with an `IndexerManager` class that:
- Manages multiple indexer instances (one per source)
- Provides methods: `addSource()`, `removeSource()`, `listSources()`, `getReports(sourceId?)`, `getReport(id)`
- Each report includes a `sourceId` field to identify its source
- Handles config file persistence on source add/remove/update

## Backend API

### New Endpoints

**GET /api/sources**
- Returns: `{ sources: [{ id, label, path, watch, reportCount }] }`
- Lists all configured sources with metadata

**POST /api/sources**
- Request: `{ label: string, path: string, watch?: boolean }`
- Validates path exists, is directory, is readable
- Generates unique ID, creates indexer, saves config
- Returns: `{ source: { id, label, path, watch } }` or error

**DELETE /api/sources/:id**
- Removes source by ID
- Closes indexer, updates config
- Allows deleting all sources (empty state is valid)
- Returns: `{ success: true }` or error

**PATCH /api/sources/:id**
- Request: `{ label?: string, watch?: boolean }`
- Updates source metadata (cannot change path)
- Returns: `{ source: { id, label, path, watch } }` or error

### Modified Endpoints

**GET /api/reports**
- Add optional `?source=<id>` query parameter
- If provided: returns reports only from that source
- If omitted: returns reports from all sources
- All reports include `sourceId` field

**GET /api/report/:id** and **GET /raw/:id**
- Search across all sources to find the report
- Return report with `sourceId` field

## Frontend UI

### Source Selector Component

- Dropdown in app header or sidebar top
- Options: "All Sources" (default) + individual source labels
- Selection persisted in localStorage
- When changed: filters all views to selected source
- Uses `?source=<id>` query parameter when fetching reports

### Settings Page

**Route**: `/settings`

**Layout**:
- Header: "Settings"
- Sources section:
  - List of sources showing: label, path, report count, watch status
  - Each source has Edit and Delete buttons
  - "Add Source" button at bottom

### Add/Edit Source Dialog

Modal with form fields:
- **Label** (text input, required)
- **Path** (text input, required, absolute path)
- **Watch for changes** (checkbox, default true)

**Validation**:
- Label cannot be empty
- Path must be absolute
- Backend validates path exists and is readable

**Feedback**:
- Show API errors (path doesn't exist, permission denied)
- On success: close dialog, refresh source list

### Modified Components

**Sidebar Navigation**:
- Add "Settings" link at bottom
- Add source selector at top (above All/Pinned/Recent)

**useReports Hook**:
- Accept optional `sourceId` parameter
- Pass to API: `/api/reports?source=${sourceId}`
- If no sourceId: fetch from all sources

**Reports List Components**:
- No visual changes - reports automatically filtered by source selector
- Folder structure reflects selected source's folders

## Startup Behavior

### Server Startup
- Remove `--root` CLI argument
- Load sources from `~/.ai-report-reader/config.json`
- If config doesn't exist: create with `{ sources: [] }`
- If `sources` array is empty: start with no sources
- Validate each source path:
  - Skip invalid sources with console warnings
  - Continue startup even if all sources invalid

### Empty State
- No valid sources: server runs, returns empty reports list
- UI shows: "No sources configured. Go to Settings to add source paths."
- Settings page always accessible

## Error Handling

### Path Validation
- **Add source**: validate exists, is directory, is readable before creating indexer
- **Duplicate paths**: allowed (different labels/settings)
- **Relative paths**: convert to absolute before saving
- **Invalid after startup**: keep in config, mark inactive in UI (optional enhancement)

### Concurrent Operations
- Serialize config file writes to prevent corruption
- Optional: hot-reload if config changes externally

### Delete Constraints
- Allow deleting all sources (UI shows empty state)
- Can delete source with active reports (they disappear from list)

### UI Feedback
- **Add source**: loading spinner during indexing, success message with report count
- **Delete source**: confirmation dialog ("Delete 'Work Reports'? This will remove X reports.")
- **API errors**: show error toast/message

## Implementation Components

### Backend Changes
1. Create `IndexerManager` class in `server/src/indexerManager.js`
2. Create `ConfigManager` for config file I/O in `server/src/configManager.js`
3. Update `server/src/index.js` to use IndexerManager
4. Add new API routes in `server/src/server.js`
5. Update existing `/api/reports` and `/api/report/:id` endpoints

### Frontend Changes
1. Create `SourceSelector` component in `web/src/ui/SourceSelector.tsx`
2. Create `SettingsView` page in `web/src/views/SettingsView.tsx`
3. Create `SourceDialog` component in `web/src/ui/SourceDialog.tsx`
4. Update `useReports` hook to accept `sourceId` parameter
5. Add `/settings` route to App.tsx
6. Update sidebar to include Settings link and source selector
7. Create API client functions in `web/src/api.ts` for source CRUD

## Success Criteria

- Users can add multiple source paths through settings UI
- Each source can be labeled and managed independently
- Source selector filters views by selected source
- Config persists across restarts
- Server starts without `--root` argument
- Empty state handled gracefully
- Path validation prevents invalid sources
