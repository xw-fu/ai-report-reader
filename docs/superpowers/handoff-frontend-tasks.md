# Multi-Source Paths Frontend Implementation - Handoff Document

**Date:** 2026-06-11  
**Session:** Subagent-Driven Development (Tasks 1-5 complete)  
**Next Session:** Continue with Tasks 6-14 (Frontend)

## Executive Summary

✅ **Backend Complete (5/5 tasks)**  
⏳ **Frontend Remaining (9 tasks)**

The backend for multi-source path support is fully implemented, tested, and working. Users can now add/remove/update source paths through REST APIs, with automatic config file persistence. The frontend needs to be built to provide the UI for source management.

## Work Location

**Worktree:** `/Users/ryan/workspace/ai-report-reader/.worktrees/multi-source-paths`  
**Branch:** `feature/multi-source-paths`  
**Plan:** `docs/superpowers/plans/2026-06-10-multi-source-paths.md`

## Completed Tasks (1-5)

### Task 1: ConfigManager ✅
- **Files:** `server/src/configManager.js`, `server/test/configManager.test.js`
- **Commit:** `2d14738`
- **Status:** Fully tested, 2 tests passing

### Task 2: IndexerManager ✅
- **Files:** `server/src/indexerManager.js`, `server/test/indexerManager.test.js`
- **Commit:** `bb9cadc` + fix `90cec96`
- **Status:** Fully tested, 10 tests passing

### Task 3: sourceId Support ✅
- **Files:** `server/src/indexer.js`
- **Commit:** `705bdb7`
- **Status:** All existing tests still passing

### Task 4: Source CRUD API Endpoints ✅
- **Files:** `server/src/api.js`, `server/test/server.test.js`
- **Commits:** `d086f0b` + fix `bd000d2`
- **Status:** 76 tests total, all passing
- **Endpoints:**
  - GET /api/sources
  - POST /api/sources
  - DELETE /api/sources/:id
  - PATCH /api/sources/:id
  - Updated: GET /api/reports?source=id
  - Updated: GET /api/report/:id
  - Updated: GET /raw/:id

### Task 5: Server Startup with Config ✅
- **Files:** `server/src/persistence.js`, `server/src/index.js`
- **Commit:** `df852b1`
- **Status:** Manually tested, auto-persistence working
- **Changes:** Removed --root argument, loads from config file

## Remaining Tasks (6-14)

### Frontend Tasks (6-12)

#### Task 6: Frontend API Client for Sources
**Complexity:** Low  
**Files:** `web/src/api.ts`  
**What:** Add TypeScript interfaces (Source, SourceInput) and functions (getSources, addSource, deleteSource, updateSource)  
**Notes:** Straightforward API client code, follow existing patterns in api.ts

#### Task 7: useSources Hook
**Complexity:** Low  
**Files:** `web/src/hooks/useSources.ts`  
**What:** React hook for fetching/managing sources with add/remove/update methods  
**Notes:** Similar to existing useReports hook pattern

#### Task 8: SourceSelector Component
**Complexity:** Low  
**Files:** `web/src/ui/SourceSelector.tsx`  
**What:** Dropdown component to select active source or "All Sources"  
**Notes:** Simple presentational component

#### Task 9: SourceDialog Component
**Complexity:** Medium  
**Files:** `web/src/ui/SourceDialog.tsx`  
**What:** Modal dialog for add/edit source with form validation  
**Notes:** Needs error handling, validation, disabled state management

#### Task 10: SettingsView Page
**Complexity:** Medium  
**Files:** `web/src/views/SettingsView.tsx`  
**What:** Settings page showing source list with add/edit/delete buttons  
**Notes:** Integrate SourceDialog, handle confirmation dialogs

#### Task 11: Update useReports Hook
**Complexity:** Low  
**Files:** `web/src/hooks/useReports.ts`  
**What:** Add optional sourceId parameter to filter reports  
**Notes:** Simple parameter addition

#### Task 12: Wire Everything Together
**Complexity:** High  
**Files:** `web/src/App.tsx`, `web/src/shell/AppShell.tsx`, `web/src/views/BrowseView.tsx`  
**What:** 
- Add SourceContext with localStorage persistence
- Add /settings route
- Add SourceSelector to sidebar
- Add Settings link to sidebar
- Update BrowseView and ShellWithHotkeys to use selectedSourceId
**Notes:** Most complex frontend task, requires careful context threading

### Testing & Documentation (13-14)

#### Task 13: Integration Tests
**Complexity:** Medium  
**Files:** `web/src/views/SettingsView.integration.test.tsx`  
**What:** Integration test for adding source through UI  
**Notes:** May require mocking API or using MSW

#### Task 14: Update README
**Complexity:** Low  
**Files:** `README.md`  
**What:** Update quick start instructions, note --root removal  
**Notes:** Simple documentation update

## Backend API Reference

### Endpoints Available

```typescript
// List all sources
GET /api/sources
Response: { sources: Source[] }

// Add new source
POST /api/sources
Body: { label: string, path: string, watch?: boolean }
Response: { source: Source } (201)
Errors: 400 (validation), 500 (indexer creation)

// Delete source
DELETE /api/sources/:id
Response: { success: true }
Errors: 404 (not found)

// Update source (label/watch only)
PATCH /api/sources/:id
Body: { label?: string, watch?: boolean }
Response: { source: Source }
Errors: 404 (not found)

// Get reports (optionally filtered)
GET /api/reports?source=<id>
Response: { reports: Report[] }

// Get single report
GET /api/report/:id
Response: { report: Report }
Errors: 404 (not found)

// Get raw file
GET /raw/:id
Response: file stream
Errors: 404 (not found)
```

### Type Definitions

```typescript
interface Source {
  id: string;           // 12-char hex
  label: string;        // User-friendly name
  path: string;         // Absolute path
  watch: boolean;       // File watching enabled
  reportCount: number;  // Number of reports in this source
}

interface Report {
  id: string;
  relPath: string;
  absPath: string;
  title: string;
  type: "html" | "md";
  folder: string;
  mtime: number;
  sizeBytes: number;
  sourceId: string;  // NEW - identifies which source
}
```

## How to Continue

### Option 1: New Subagent-Driven Session (Recommended)

Start a fresh Claude Code session and use:

```
I need to continue implementing Tasks 6-14 from the multi-source paths plan.

Context:
- Backend is complete (Tasks 1-5)
- Working in worktree: .worktrees/multi-source-paths
- Plan file: docs/superpowers/plans/2026-06-10-multi-source-paths.md
- Handoff doc: docs/superpowers/handoff-frontend-tasks.md

Please use subagent-driven-development to implement the remaining frontend tasks.
```

### Option 2: Manual Implementation

If implementing manually:

1. **Start server:** `cd .worktrees/multi-source-paths && npm run dev:server`
2. **Start web dev:** `cd .worktrees/multi-source-paths && npm run dev:web`
3. **Implement tasks 6-12** following the plan
4. **Test in browser:** http://localhost:5173
5. **Run tests:** `npm test`

### Option 3: Executing Plans Skill

Use the `superpowers:executing-plans` skill to batch-execute tasks 6-14.

## Testing the Backend

### Manual Testing Steps

1. **Start server:**
   ```bash
   cd .worktrees/multi-source-paths
   npm run dev:server
   ```

2. **Add a source:**
   ```bash
   curl -X POST http://localhost:5174/api/sources \
     -H "Content-Type: application/json" \
     -d '{"label":"Test Source","path":"/tmp/test-reports","watch":false}'
   ```

3. **List sources:**
   ```bash
   curl http://localhost:5174/api/sources
   ```

4. **Verify config file:**
   ```bash
   cat ~/.ai-report-reader/config.json
   ```

5. **Restart server and verify source persisted**

### Automated Tests

All 76 backend tests pass:
```bash
cd .worktrees/multi-source-paths
npm test
```

## Known Issues & Considerations

### ✅ Resolved Issues
- Health endpoint now supports both single and multi-source modes
- Label validation prevents empty labels in PATCH
- Boolean validation for watch parameter is strict
- Resource leaks in tests fixed
- All updateSource functionality tested

### ⚠️ Future Considerations
- **Max sources limit:** Currently unlimited. Consider adding 100 source limit to prevent DoS
- **Symlink handling:** Paths are resolved but not validated against symlinks
- **Rate limiting:** POST /api/sources has no rate limiting
- **API documentation:** No OpenAPI/Swagger docs yet

### 💡 Frontend Notes
- Remember to handle empty state (no sources configured)
- Source selector should persist selection to localStorage
- Settings page needs confirmation dialog for delete
- Consider showing loading states during source operations
- Test with multiple sources containing many reports

## Git Status

### Current Branch
```
feature/multi-source-paths
```

### Recent Commits
```
df852b1 feat: add config persistence and remove --root requirement
bd000d2 fix(api): add health endpoint mode detection, label validation
d086f0b feat: add source CRUD API endpoints with IndexerManager support
90cec96 test(indexerManager): add updateSource tests and fix resource leaks
705bdb7 feat(server): add sourceId support to indexer
bb9cadc feat(server): add IndexerManager for multi-source management
2d14738 feat(server): add ConfigManager for config file I/O
```

### Merge Strategy

When ready to merge to main:

1. **Run all tests:** `npm test` (should be 76+ passing)
2. **Manual testing:** Test source CRUD operations
3. **Build web:** `npm run build`
4. **Merge:** `git checkout main && git merge feature/multi-source-paths`
5. **Tag:** Consider tagging as `v1.0.0-multi-source`

## Success Criteria

### For Tasks 6-14 Completion

- ✅ All frontend components render without errors
- ✅ User can add sources through Settings page
- ✅ User can edit source labels through Settings page
- ✅ User can delete sources with confirmation
- ✅ Source selector filters reports correctly
- ✅ "All Sources" option shows reports from all sources
- ✅ Settings page shows accurate report counts
- ✅ Empty state handled (no sources configured)
- ✅ Integration test passes
- ✅ README updated
- ✅ All tests passing (target: 90+ tests)

### Visual Testing Checklist

When implementing Task 12:
- [ ] SourceSelector appears in sidebar above All/Pinned/Recent
- [ ] Settings link appears at bottom of sidebar
- [ ] Settings page shows source list with Edit/Delete buttons
- [ ] Add Source button opens dialog
- [ ] Dialog validates empty labels
- [ ] Dialog validates empty paths
- [ ] Delete shows confirmation dialog
- [ ] Source selector persists selection on page reload
- [ ] Reports update when source selector changes
- [ ] Dark mode works for all new components

## Questions & Answers

**Q: Can I switch back to the main branch?**  
A: Yes, but work from the worktree. The main repo is clean. To switch worktree: `cd .worktrees/multi-source-paths`

**Q: What if tests fail?**  
A: Check if you're in the worktree. Run `npm install` if dependencies are missing.

**Q: Should I follow TDD for frontend tasks?**  
A: Yes for Tasks 6-11 (components/hooks). Task 12 is integration so manual testing is fine. Task 13 adds integration tests.

**Q: Can I modify the plan?**  
A: Minor adjustments are fine. Major changes should update the design doc first.

**Q: What if I find bugs in the backend?**  
A: Fix them in the worktree, commit with "fix(server): ..." message, ensure tests pass.

## Resources

- **Plan:** `docs/superpowers/plans/2026-06-10-multi-source-paths.md`
- **Design:** `docs/superpowers/specs/2026-06-10-multi-source-paths-design.md`
- **Tests:** Run `npm test` from worktree
- **Dev server:** `npm run dev:server` and `npm run dev:web` in separate terminals

## Contact Points

If continuing as a new agent/session:
- Read this handoff document first
- Check git log to understand completed work
- Run tests to verify backend still works
- Start with Task 6 and proceed sequentially

---

**Ready to continue!** Backend is solid, tested, and ready for the frontend.
