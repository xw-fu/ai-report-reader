# AI Report Reader — UI/UX Redesign

Status: Design approved, ready for implementation plan
Date: 2026-05-15
Scope: Frontend only (`web/`); `server/` is untouched

## Goal

Replace the current generic Tailwind UI with a modern, opinionated experience inspired by Anthropic's visual language. Reorganize navigation around a 2-pane shell with three modes (Home, Browse, Focus) so users can both browse a many-report library and read one report deeply.

## Non-goals

- Any backend change (no new endpoints, no schema change to the `Report` type)
- Authentication, multi-user, or remote hosting (the tool stays bound to `127.0.0.1`)
- Tags, custom labels, folder hierarchy beyond the current single-level parent
- TOC for long reports, print view, export, share
- Manual light/dark toggle (system preference only in v1)
- Multi-select on rows or batch operations
- Settings page

## Information architecture

The shell is a 2-pane layout: a fixed `LeftNav` (~220px) and a `Main` area that swaps between three mutually-exclusive modes via URL routes.

### Left nav (always visible)

- App title (serif)
- Search input + `⌘K` palette trigger
- Primary nav: **Home**, **All reports**, **Pinned**, **Recently viewed**
- **Folders** section — flat list of unique parent dirs with counts (matches today's data model)
- **Type** filter — `HTML 28` / `MD 14` chips, click to toggle (multi-select)
- Footer: "synced just now / 2s ago" hint

### Modes

| Mode | Route | Layout |
|---|---|---|
| Home | `/` | Recent strip (3–6 cards) + folder grid |
| Browse | `/all`, `/folder/:name`, `/pinned`, `/recent` | List pane (~280px) on the left of Main + reader on the right |
| Focus | `/r/:id` | Reader full-width inside the shell; left nav collapses to a 48px icon rail |

The "Recently viewed" left-nav item maps to `/recent`, which is a Browse view scoped to the contents of `useRecentlyViewed()`, ordered newest first.

### Keyboard

- `⌘K` — open command palette (fuzzy match titles + paths, Enter opens in current mode)
- `⌘\` — toggle Focus ⇄ Browse (preserves scroll position)
- `Esc` — closes palette; if no palette open, exits Focus to the route in `?from=…`, falling back to `/all` when `from` is absent

### Navigation rules

- Clicking a card on **Home** navigates to **Focus** (the user came from a card, they want to read). `⌘\` peeks the surrounding list by switching to Browse.
- Clicking a row in a **Browse** list keeps the user in Browse (sidebar list stays visible).
- Browse views accept `?q=…` (debounced search) and `?type=…` (filter chip state) on top of the route. Refresh-safe and shareable across tabs. The `type` parameter is a comma-separated list (e.g., `?type=html`, `?type=md`, `?type=html,md`); absent or empty means no type filter.
- Focus accepts `?from=…` to render a breadcrumb back-link to the originating Browse view.

## Visual design system

System-stack typography only — no font downloads.

### Palette (Tailwind semantic tokens)

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#F5F4ED` | `#262624` | App canvas, reader |
| `panel` | `#FAFAF7` | `#2C2B29` | List pane, cards |
| `nav` | `#EFEDE3` | `#1F1E1D` | Left nav |
| `border` | `#E5E2D6` | `#3A3835` | Hairlines |
| `ink` | `#1F1E1D` | `#F0EEE6` | Body text |
| `muted` | `#7A7771` | `#8A8780` | Meta, subdued |
| `accent` | `#CC785C` | `#CC785C` | Selection, active nav, links |
| `accent-bg` | `#F4E3DA` | `#3D2A21` | Selected row backdrop |
| `html-bg` / `html-fg` | `#E8DCD3` / `#9A4F38` | `#4A332A` / `#E89A82` | HTML badge |
| `md-bg` / `md-fg` | `#DDE3D4` / `#3F5933` | `#2C3527` / `#A6C490` | MD badge |

These are exposed as Tailwind colors (e.g., `bg-bg`, `text-ink`, `border-border`) so component code never references raw hex.

### Typography

- Serif: `ui-serif, Georgia, "Iowan Old Style", serif` — app title, report titles in reader header, dashboard "Welcome back"
- Sans: `ui-sans-serif, system-ui, -apple-system, "Inter var", sans-serif` — everything else
- Mono: `ui-monospace, SFMono-Regular, Menlo, monospace` — paths, shortcuts

### Type scale

`xs 12 / sm 13 / base 14 / lg 16 / xl 20 / 2xl 26` — slightly smaller than Tailwind defaults for density.

### Spacing, radius, borders

Tailwind defaults for spacing. Standardize on `rounded-md` (6px) for inputs/cards, `rounded-sm` (3px) for badges. Hairline borders only — no shadows on UI chrome.

### Dark mode

Stay on `darkMode: "media"` (system preference). No manual toggle in v1.

### Reusable UI components

`Badge` (HTML / MD variants), `NavItem` (icon + label + count + active state), `Pill` (filter chips), `KbdHint` (mono shortcut text), `Card` (dashboard / folder), `Button` (default, ghost, icon-only), `Input` (search + palette), `Skeleton`, `EmptyState`.

## Features

All client-side. No backend changes. State persists in `localStorage`.

| Feature | Behavior | Storage |
|---|---|---|
| ⌘K palette | Modal overlay; fuzzy match over `title + relPath`; arrow keys + Enter; Esc closes. Opens the report in the current mode. | none |
| Pinned | Star icon on every list row + reader header. Toggle on click. Left-nav "Pinned" entry shows count + dedicated list. | `localStorage["arr.pinned"]` (array of `id`) |
| Recently viewed | Auto-tracked when a report opens. Last 10, deduped, newest first. Visible in left nav and as the first row of cards on Home. | `localStorage["arr.recent"]` (array of `{id, openedAt}`) |
| Home dashboard | "Welcome back" header → Recent strip (3–6 cards) → "Browse by folder" grid (one card per folder with report count and a relative-time hint for the most recently modified report in that folder, e.g., "5 reports · updated 2h ago"). | derived |
| Type filter chips | Click to toggle; multi-select (HTML + MD = both). Reflected in URL as `?type=…`. | URL |
| Folders nav | Flat list of unique parent dirs with counts. Active folder highlighted. Click → Browse for that folder. | derived |
| Search input | Inline debounced filter on the current Browse list. Reflected in URL as `?q=…`. | URL |
| Focus mode | `⌘\` toggles. Left nav collapses to 48px icon rail. | URL determines mode |
| Live updates | Backend already pushes via watcher; frontend already polls `/api/reports`. Add a "synced …" hint in the nav footer using `lastFetchedAt`. | derived |

## Reader behavior

### HTML viewer

- Keep iframe approach with the same sandbox: `allow-scripts allow-same-origin allow-forms allow-popups`
- iframe `src={rawUrl(id)}` fills the available pane
- Loading: brief skeleton (cream rectangles) while `/raw/:id` resolves; the iframe handles its own document load
- Error: if `/raw/:id` returns 404 (file deleted between list refresh and click), show "This report is gone — it may have been deleted" with a back button

### Markdown viewer

- Keep `react-markdown` + `remark-gfm` + `rehype-highlight`
- Wrap in Tailwind `prose` with cream-aware overrides — body text in `ink`, links in `accent`, code blocks on `panel`, blockquote left-border in `accent` at low opacity
- Max width `max-w-3xl` centered (~672px) — matches today
- `highlight.js` themes already conditional on `prefers-color-scheme` — keep
- Loading: 6-line skeleton

### Shared reader header (used in both Browse and Focus)

```
[serif title]   [mono relPath]                     [☆ Pin] [↗ Open] [⎘ Copy path] [⌘\ Focus]
```

### Cross-mode behavior

- Switching Browse ⇄ Focus preserves scroll position in the reader
- Pin state and Recently-viewed log fire on first render of a new report id, not on mode toggle
- Esc in Focus → Browse with the sidebar list scrolled to the active row

### Title parsing

Existing `parseTitle` (first H1 or `<title>`) is unchanged. YAML frontmatter `title:` parsing is out of scope.

### Iframe theming

Cream theme stops at the iframe border. User-authored HTML reports keep their own styling — intentional, since they may include charts and layouts that should not be re-themed by us.

## State, data flow, routing

Three sources of truth, in priority order:

1. URL — drives mode, view, filters, search
2. Server (`/api/reports`) — the report collection
3. localStorage — pinned and recently-viewed

### URL examples

```
/                                   Home
/all                                Browse, all reports
/folder/weekly                      Browse, scoped to "weekly"
/pinned                             Browse, pinned only
/recent                             Browse, recently viewed
/r/abc123                           Focus, single report
/all?q=revenue&type=html            Browse with search + single-type filter
/all?type=html,md                   Browse with multi-select type filter
/r/abc123?from=/folder/weekly       Focus with breadcrumb back-link
```

### Routing

Add `react-router-dom`. One `<Routes>` block, ~5 routes. Hand-rolled history is rejected because deep-linking, refresh, and back/forward are required.

### Hooks

- `useReports()` (existing) — extend to expose `lastFetchedAt`
- `useLocalStorageState<T>(key, initial)` — write-through, JSON-serialized, listens to `storage` event for cross-tab sync
- `usePinned()` — wraps localStorage; exposes `togglePin(id)` and `isPinned(id)`
- `useRecentlyViewed()` — append on report open, cap at 10, dedupe; returns `recent[]` of `{id, openedAt}`
- `useReportById(id)` — derives from `useReports().reports`; no extra fetch

### Derivations (no new server endpoints)

- Folder counts: `groupBy(reports, r => r.folder)`
- Type counts: `reports.filter(r => r.type === 'html').length`
- Recent cards on Home: intersect `recent[]` with current report list (drops stale ids)

### Edge cases

- Report deleted on disk while open in reader → existing `App.tsx` logic drops the selection; reader shows the "gone" state
- Pinned id no longer in list → silently filtered out of the Pinned view (deletes are not user errors)
- Folder disappears (last report removed) → folder hides from nav automatically (derived)
- Refreshing on `/r/:id` before reports load → show skeleton until list arrives, then resolve report

## Tech approach

Frontend-only. `server/` is unchanged.

### New dependencies

- `react-router-dom` (~12kb)
- No fuzzy-match library — a ~30-line scorer in `util/fuzzy.ts` is sufficient at this scope

### Tailwind config changes

- Extend `theme.colors` with the semantic tokens above
- Extend `theme.fontFamily` with `serif`, `sans`, `mono`
- Keep `darkMode: "media"`

### File layout under `web/src/`

```
App.tsx                       # <BrowserRouter> + <Routes>
shell/
  AppShell.tsx                # LeftNav + <Outlet/>
  LeftNav.tsx
  NavItem.tsx
views/
  HomeView.tsx                # Recent strip + folder grid
  BrowseView.tsx              # ListPane + ReaderPane
  FocusView.tsx               # ReaderPane full-width
  components/
    ListPane.tsx
    ReaderPane.tsx            # routes to HtmlViewer or MarkdownViewer
    ReaderHeader.tsx          # shared between Browse & Focus
ui/
  Badge.tsx Pill.tsx Card.tsx Button.tsx Input.tsx KbdHint.tsx Skeleton.tsx EmptyState.tsx
palette/
  CommandPalette.tsx
hooks/
  useReports.ts               # existing, light tweaks (lastFetchedAt)
  useLocalStorageState.ts     # new
  usePinned.ts                # new
  useRecentlyViewed.ts        # new
  useReportById.ts            # new
util/
  fuzzy.ts                    # new
  time.ts                     # existing
```

### Components retired (replaced)

`ReportList`, `ReportRow`, `DetailView`.

### Components kept (lightly refactored)

`HtmlViewer`, `MarkdownViewer` — the per-viewer header is pulled into the shared `ReaderHeader`.

### Build and run

Unchanged: `npm run dev:server`, `npm run dev:web`, `npm test`, `npm run build`, `npm start -- --root /…`.

## Testing

Vitest + React Testing Library (added to `web/`).

### Unit

- `useLocalStorageState` — read/write, JSON round-trip, `storage` event sync
- `usePinned` — toggle, isPinned, persistence across mounts
- `useRecentlyViewed` — append, cap at 10, dedupe, newest first
- `fuzzy` — ranking, ties, empty input

### Component

- `CommandPalette` — open/close, arrow navigation, Enter selects, Esc closes
- `LeftNav` — active state for each route
- `Badge` — HTML / MD variants
- `ReaderHeader` — Pin toggle, Copy path, Open ↗, Focus toggle wiring

### Integration

- Routing transitions: `/` → `/all` → `/r/:id` → Esc back
- Focus toggle preserves scroll position in the reader
- Deleted-report fallback in reader (mock 404 from `/raw/:id`)

### Manual smoke checklist (UI-heavy — verify in browser before claiming done)

- Each route renders correctly (`/`, `/all`, `/folder/:name`, `/pinned`, `/r/:id`)
- Light/dark swap follows system preference
- ⌘K opens, filters, navigates
- ⌘\ toggles Focus ⇄ Browse
- Esc closes palette and exits Focus
- Pin toggle survives page reload
- Recently-viewed updates and caps at 10
- iframe sandbox attributes still applied to HTML reports
- Watcher updates appear in the list without manual refresh

### Server tests

Unchanged.

## Migration

Single redesign branch off `main`. Replace `web/src/App.tsx` and the contents of `web/src/components/`. Backend and existing tests untouched. README dev instructions stay the same.

## Open questions

None. All design decisions are resolved as documented above.
