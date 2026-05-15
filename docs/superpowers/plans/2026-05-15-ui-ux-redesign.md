# UI/UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing single-list/single-detail UI with a 2-pane shell (LeftNav + Main) that swaps between Home / Browse / Focus modes via URL routes, themed with an Anthropic-inspired warm cream palette.

**Architecture:** Frontend-only redesign of `web/`. Add `react-router-dom` for URL-driven mode switching. Replace `ReportList` / `ReportRow` / `DetailView` with a router shell, three view components, and a small UI primitives library. Persist `pinned` and `recentlyViewed` in `localStorage` via custom hooks. Tailwind palette is extended with CSS custom properties so a single set of token classes (`bg-bg`, `text-ink`, etc.) works in both light and dark modes.

**Tech Stack:** React 18 + TypeScript + Vite + Tailwind 3, `react-router-dom@^6`, Vitest + React Testing Library + jsdom for tests. No backend changes.

---

## File Structure

### New files
- `web/src/App.tsx` — replaced; `<BrowserRouter>` + `<Routes>`
- `web/src/shell/AppShell.tsx` — LeftNav + `<Outlet/>`
- `web/src/shell/LeftNav.tsx`
- `web/src/shell/NavItem.tsx`
- `web/src/views/HomeView.tsx`
- `web/src/views/BrowseView.tsx`
- `web/src/views/FocusView.tsx`
- `web/src/views/components/ListPane.tsx`
- `web/src/views/components/ReaderPane.tsx`
- `web/src/views/components/ReaderHeader.tsx`
- `web/src/ui/Badge.tsx`
- `web/src/ui/Pill.tsx`
- `web/src/ui/Card.tsx`
- `web/src/ui/Button.tsx`
- `web/src/ui/Input.tsx`
- `web/src/ui/KbdHint.tsx`
- `web/src/ui/Skeleton.tsx`
- `web/src/ui/EmptyState.tsx`
- `web/src/palette/CommandPalette.tsx`
- `web/src/hooks/useLocalStorageState.ts`
- `web/src/hooks/usePinned.ts`
- `web/src/hooks/useRecentlyViewed.ts`
- `web/src/hooks/useReportById.ts`
- `web/src/util/fuzzy.ts`
- `web/test/setup.ts`
- `web/vitest.config.ts`

### Modified files
- `web/package.json` — deps + test script
- `web/tailwind.config.js` — semantic color tokens + font stacks + type scale
- `web/src/index.css` — CSS variables for tokens, base body styles, prose overrides
- `web/src/index.html` — drop hard-coded body classes (now styled via CSS)
- `web/src/hooks/useReports.ts` — expose `lastFetchedAt`
- `web/src/components/HtmlViewer.tsx` — moves to `web/src/views/components/HtmlViewer.tsx`, header removed
- `web/src/components/MarkdownViewer.tsx` — moves to `web/src/views/components/MarkdownViewer.tsx`, header removed, prose overrides
- `package.json` — root `test` runs both workspaces
- `.gitignore` — add `web/coverage/` (vitest output)

### Deleted files
- `web/src/components/ReportList.tsx`
- `web/src/components/ReportRow.tsx`
- `web/src/components/DetailView.tsx`

---

## Task 1: Install web dependencies

**Files:**
- Modify: `web/package.json`

- [ ] **Step 1: Install runtime + dev deps**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npm install react-router-dom@^6
npm install -D vitest@^1.6.0 jsdom@^24 @testing-library/react@^16 @testing-library/jest-dom@^6 @testing-library/user-event@^14 @types/node
```

- [ ] **Step 2: Verify package.json picked up the deps**

Run from `/Users/ryan/workspace/tools/ai-report-reader/web`:
```bash
node -e "const p=require('./package.json');console.log(p.dependencies['react-router-dom'], p.devDependencies.vitest)"
```
Expected: prints two version strings (e.g. `^6.x.x ^1.6.0`).

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/package.json web/package-lock.json
git commit -m "chore(web): add react-router-dom and vitest test stack"
```

---

## Task 2: Wire up Vitest in web/

**Files:**
- Create: `web/vitest.config.ts`
- Create: `web/test/setup.ts`
- Modify: `web/package.json` (add `test` script)
- Modify: `package.json` (root — run both workspace tests)
- Modify: `.gitignore`

- [ ] **Step 1: Create `web/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    css: false,
  },
});
```

- [ ] **Step 2: Create `web/test/setup.ts`**

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 3: Add `test` script to `web/package.json`**

In `web/package.json`, add inside `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 4: Update root `package.json` test script to fan out**

Replace the root `"test"` script with:
```json
"test": "npm --workspace server run test && npm --workspace web run test"
```

- [ ] **Step 5: Add coverage dir to `.gitignore`**

Append:
```
web/coverage/
```

- [ ] **Step 6: Verify Vitest runs (no tests yet → exits 0)**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run
```
Expected: prints "No test files found" and exits 0. (Vitest treats this as success.)

- [ ] **Step 7: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/vitest.config.ts web/test/setup.ts web/package.json package.json .gitignore
git commit -m "chore(web): vitest config + jsdom setup; root test fans out"
```

---

## Task 3: Tailwind theme — semantic color tokens via CSS variables

Use CSS custom properties so a single token (`bg-bg`, `text-ink`, …) works in both light and dark modes. Avoids `dark:` prefixes scattered through every component.

**Files:**
- Modify: `web/tailwind.config.js`
- Modify: `web/src/index.css`
- Modify: `web/index.html`

- [ ] **Step 1: Replace `web/tailwind.config.js`**

```js
/** @type {import('tailwindcss').Config} */
import typography from "@tailwindcss/typography";

const tokenColor = (varName) => `rgb(var(--${varName}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        bg:           tokenColor("bg"),
        panel:        tokenColor("panel"),
        nav:          tokenColor("nav"),
        border:       tokenColor("border"),
        ink:          tokenColor("ink"),
        muted:        tokenColor("muted"),
        accent:       tokenColor("accent"),
        "accent-bg":  tokenColor("accent-bg"),
        "html-bg":    tokenColor("html-bg"),
        "html-fg":    tokenColor("html-fg"),
        "md-bg":      tokenColor("md-bg"),
        "md-fg":      tokenColor("md-fg"),
      },
      fontFamily: {
        serif: ['ui-serif', 'Georgia', '"Iowan Old Style"', 'serif'],
        sans:  ['ui-sans-serif', 'system-ui', '-apple-system', '"Inter var"', 'sans-serif'],
        mono:  ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        xs:   ["12px", { lineHeight: "16px" }],
        sm:   ["13px", { lineHeight: "18px" }],
        base: ["14px", { lineHeight: "20px" }],
        lg:   ["16px", { lineHeight: "22px" }],
        xl:   ["20px", { lineHeight: "28px" }],
        "2xl":["26px", { lineHeight: "32px" }],
      },
    },
  },
  plugins: [typography],
};
```

- [ ] **Step 2: Replace `web/src/index.css`**

```css
@import "highlight.js/styles/github.css";
@import "highlight.js/styles/github-dark.css" (prefers-color-scheme: dark);

@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --bg:         245 244 237;
    --panel:      250 250 247;
    --nav:        239 237 227;
    --border:     229 226 214;
    --ink:         31  30  29;
    --muted:      122 119 113;
    --accent:     204 120  92;
    --accent-bg:  244 227 218;
    --html-bg:    232 220 211;
    --html-fg:    154  79  56;
    --md-bg:      221 227 212;
    --md-fg:       63  89  51;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg:         38  38  36;
      --panel:      44  43  41;
      --nav:        31  30  29;
      --border:     58  56  53;
      --ink:       240 238 230;
      --muted:     138 135 128;
      --accent:    204 120  92;
      --accent-bg:  61  42  33;
      --html-bg:    74  51  42;
      --html-fg:   232 154 130;
      --md-bg:      44  53  39;
      --md-fg:     166 196 144;
    }
  }
  html, body, #root { height: 100%; }
  body {
    @apply bg-bg text-ink font-sans text-base antialiased;
  }
}
```

- [ ] **Step 3: Strip the hard-coded body classes from `web/index.html`**

Replace this line:
```html
<body class="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
```
with:
```html
<body>
```

- [ ] **Step 4: Sanity check — Vite dev server boots and shows the cream background**

Pick a directory of any HTML/MD reports as `--root`, then in two terminals:
```bash
# terminal 1
cd /Users/ryan/workspace/tools/ai-report-reader
npm run dev:server -- --root /tmp
# terminal 2
npm run dev:web
```
Open `http://localhost:5173`. Expected: page loads (existing components still render with old colors); body background is now the cream `#F5F4ED` (or warm dark `#262624` if your system is in dark mode). Stop both servers.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/tailwind.config.js web/src/index.css web/index.html
git commit -m "feat(web): semantic color tokens via CSS variables; cream + clay theme"
```

---

## Task 4: `util/fuzzy.ts` — fuzzy match scorer (TDD)

Subsequence fuzzy match used by the command palette. Higher score = better match. `0` means no match. Bonuses for: matching at the start, matching after a separator (`/` `_` `-` ` `), matching consecutive chars.

**Files:**
- Create: `web/src/util/fuzzy.ts`
- Test: `web/src/util/fuzzy.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `web/src/util/fuzzy.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
  it("returns 0 when query has no characters in target", () => {
    expect(fuzzyScore("xyz", "hello")).toBe(0);
  });

  it("returns > 0 when all chars appear in order", () => {
    expect(fuzzyScore("abc", "a-b-c")).toBeGreaterThan(0);
  });

  it("ranks exact-prefix matches higher than scattered matches", () => {
    expect(fuzzyScore("rev", "revenue.html"))
      .toBeGreaterThan(fuzzyScore("rev", "user-review-summary.html"));
  });

  it("ranks consecutive matches higher than spread-out matches", () => {
    expect(fuzzyScore("rev", "revenue"))
      .toBeGreaterThan(fuzzyScore("rev", "r-e-v"));
  });

  it("is case-insensitive", () => {
    expect(fuzzyScore("REV", "revenue")).toBe(fuzzyScore("rev", "revenue"));
  });

  it("treats empty query as a match against any target", () => {
    expect(fuzzyScore("", "anything")).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the test — expect failure (file missing)**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/util/fuzzy.test.ts
```
Expected: FAIL with "Cannot find module './fuzzy'".

- [ ] **Step 3: Write minimal implementation in `web/src/util/fuzzy.ts`**

```ts
export function fuzzyScore(query: string, target: string): number {
  if (!query) return 1;
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let score = 0;
  let qi = 0;
  let lastMatchIndex = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] !== q[qi]) continue;
    let bonus = 1;
    if (ti === 0) bonus += 5;                                      // prefix
    if (ti > 0 && /[\/_\-\s.]/.test(t[ti - 1])) bonus += 2;        // post-separator
    if (ti === lastMatchIndex + 1) bonus += 3;                     // consecutive
    score += bonus;
    lastMatchIndex = ti;
    qi++;
  }
  return qi === q.length ? score : 0;
}
```

- [ ] **Step 4: Re-run the tests**

```bash
npx vitest run src/util/fuzzy.test.ts
```
Expected: 6 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/util/fuzzy.ts web/src/util/fuzzy.test.ts
git commit -m "feat(web): fuzzyScore for command palette ranking"
```

---

## Task 5: `useLocalStorageState` hook (TDD)

Generic hook: `useLocalStorageState<T>(key, initial)` — reads on mount, writes on change, syncs across tabs via the `storage` event.

**Files:**
- Create: `web/src/hooks/useLocalStorageState.ts`
- Test: `web/src/hooks/useLocalStorageState.test.tsx`

- [ ] **Step 1: Write the failing tests**

Create `web/src/hooks/useLocalStorageState.test.tsx`:
```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorageState } from "./useLocalStorageState";

describe("useLocalStorageState", () => {
  beforeEach(() => localStorage.clear());

  it("returns the initial value when nothing is stored", () => {
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("init");
  });

  it("returns the stored value on mount", () => {
    localStorage.setItem("k", JSON.stringify("stored"));
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("stored");
  });

  it("writes through to localStorage on update", () => {
    const { result } = renderHook(() => useLocalStorageState<number>("n", 0));
    act(() => result.current[1](42));
    expect(JSON.parse(localStorage.getItem("n")!)).toBe(42);
    expect(result.current[0]).toBe(42);
  });

  it("syncs when another tab dispatches a storage event", () => {
    const { result } = renderHook(() => useLocalStorageState<string>("k", "a"));
    act(() => {
      localStorage.setItem("k", JSON.stringify("b"));
      window.dispatchEvent(new StorageEvent("storage", {
        key: "k",
        newValue: JSON.stringify("b"),
      }));
    });
    expect(result.current[0]).toBe("b");
  });

  it("falls back to initial when stored JSON is corrupt", () => {
    localStorage.setItem("k", "{not json");
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("init");
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/hooks/useLocalStorageState.test.tsx
```
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `web/src/hooks/useLocalStorageState.ts`**

```ts
import { useCallback, useEffect, useState } from "react";

export function useLocalStorageState<T>(
  key: string,
  initial: T,
): [T, (next: T) => void] {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  };
  const [value, setValue] = useState<T>(read);

  const write = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // quota exceeded etc. — keep in-memory state, drop persistence
      }
    },
    [key],
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue == null) return;
      try {
        setValue(JSON.parse(e.newValue) as T);
      } catch {
        // ignore malformed cross-tab writes
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  return [value, write];
}
```

- [ ] **Step 4: Re-run**

```bash
npx vitest run src/hooks/useLocalStorageState.test.tsx
```
Expected: 5 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/hooks/useLocalStorageState.ts web/src/hooks/useLocalStorageState.test.tsx
git commit -m "feat(web): useLocalStorageState hook with cross-tab sync"
```

---

## Task 6: `usePinned` hook (TDD)

**Files:**
- Create: `web/src/hooks/usePinned.ts`
- Test: `web/src/hooks/usePinned.test.tsx`

- [ ] **Step 1: Write the failing tests**

```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePinned } from "./usePinned";

describe("usePinned", () => {
  beforeEach(() => localStorage.clear());

  it("starts empty", () => {
    const { result } = renderHook(() => usePinned());
    expect(result.current.ids).toEqual([]);
    expect(result.current.isPinned("x")).toBe(false);
  });

  it("toggles a pin on", () => {
    const { result } = renderHook(() => usePinned());
    act(() => result.current.togglePin("a"));
    expect(result.current.isPinned("a")).toBe(true);
    expect(result.current.ids).toEqual(["a"]);
  });

  it("toggles a pin off", () => {
    const { result } = renderHook(() => usePinned());
    act(() => result.current.togglePin("a"));
    act(() => result.current.togglePin("a"));
    expect(result.current.isPinned("a")).toBe(false);
    expect(result.current.ids).toEqual([]);
  });

  it("persists across remounts", () => {
    const first = renderHook(() => usePinned());
    act(() => first.result.current.togglePin("x"));
    first.unmount();
    const second = renderHook(() => usePinned());
    expect(second.result.current.isPinned("x")).toBe(true);
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
npx vitest run src/hooks/usePinned.test.tsx
```
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `web/src/hooks/usePinned.ts`**

```ts
import { useCallback } from "react";
import { useLocalStorageState } from "./useLocalStorageState";

const KEY = "arr.pinned";

export function usePinned() {
  const [ids, setIds] = useLocalStorageState<string[]>(KEY, []);
  const isPinned = useCallback((id: string) => ids.includes(id), [ids]);
  const togglePin = useCallback(
    (id: string) => {
      setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    },
    [ids, setIds],
  );
  return { ids, isPinned, togglePin };
}
```

- [ ] **Step 4: Re-run**

```bash
npx vitest run src/hooks/usePinned.test.tsx
```
Expected: 4 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/hooks/usePinned.ts web/src/hooks/usePinned.test.tsx
git commit -m "feat(web): usePinned hook"
```

---

## Task 7: `useRecentlyViewed` hook (TDD)

Append-on-open, dedupe (move-to-front), cap at 10. Each entry is `{ id, openedAt }`.

**Files:**
- Create: `web/src/hooks/useRecentlyViewed.ts`
- Test: `web/src/hooks/useRecentlyViewed.test.tsx`

- [ ] **Step 1: Write the failing tests**

```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRecentlyViewed } from "./useRecentlyViewed";

describe("useRecentlyViewed", () => {
  beforeEach(() => localStorage.clear());

  it("starts empty", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current.entries).toEqual([]);
  });

  it("appends and orders newest first", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    act(() => result.current.markViewed("b"));
    expect(result.current.entries.map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("dedupes by moving the existing entry to the front", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    act(() => result.current.markViewed("b"));
    act(() => result.current.markViewed("a"));
    expect(result.current.entries.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("caps at 10 entries", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => {
      for (let i = 0; i < 15; i++) result.current.markViewed(`id${i}`);
    });
    expect(result.current.entries).toHaveLength(10);
    expect(result.current.entries[0].id).toBe("id14");
  });

  it("stamps openedAt with the current time", () => {
    const before = Date.now();
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    const after = Date.now();
    expect(result.current.entries[0].openedAt).toBeGreaterThanOrEqual(before);
    expect(result.current.entries[0].openedAt).toBeLessThanOrEqual(after);
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
npx vitest run src/hooks/useRecentlyViewed.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement `web/src/hooks/useRecentlyViewed.ts`**

```ts
import { useCallback } from "react";
import { useLocalStorageState } from "./useLocalStorageState";

export type RecentEntry = { id: string; openedAt: number };
const KEY = "arr.recent";
const CAP = 10;

export function useRecentlyViewed() {
  const [entries, setEntries] = useLocalStorageState<RecentEntry[]>(KEY, []);
  // Read straight from localStorage instead of the closed-over `entries` so
  // multiple markViewed() calls inside a single render (e.g. rapid Home →
  // report → back → another report navigation) operate on the latest persisted
  // state rather than the stale closure value.
  const markViewed = useCallback(
    (id: string) => {
      let current: RecentEntry[] = [];
      try {
        const raw = localStorage.getItem(KEY);
        if (raw != null) current = JSON.parse(raw) as RecentEntry[];
      } catch {
        current = [];
      }
      const without = current.filter((e) => e.id !== id);
      const next = [{ id, openedAt: Date.now() }, ...without].slice(0, CAP);
      setEntries(next);
    },
    [setEntries],
  );
  return { entries, markViewed };
}
```

- [ ] **Step 4: Re-run**

```bash
npx vitest run src/hooks/useRecentlyViewed.test.tsx
```
Expected: 5 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/hooks/useRecentlyViewed.ts web/src/hooks/useRecentlyViewed.test.tsx
git commit -m "feat(web): useRecentlyViewed hook (dedupe + cap 10)"
```

---

## Task 8: Extend `useReports` to expose `lastFetchedAt` + add `useReportById`

**Files:**
- Modify: `web/src/hooks/useReports.ts`
- Create: `web/src/hooks/useReportById.ts`

- [ ] **Step 1: Replace `web/src/hooks/useReports.ts`**

```ts
import { useCallback, useEffect, useState } from "react";
import { fetchReports, type Report } from "../api";

type State =
  | { status: "loading"; reports: Report[]; lastFetchedAt: number | null }
  | { status: "ready"; reports: Report[]; lastFetchedAt: number }
  | { status: "error"; reports: Report[]; lastFetchedAt: number | null; error: string };

export function useReports() {
  const [state, setState] = useState<State>({
    status: "loading",
    reports: [],
    lastFetchedAt: null,
  });

  const load = useCallback(async () => {
    try {
      const reports = await fetchReports();
      setState({ status: "ready", reports, lastFetchedAt: Date.now() });
    } catch (e) {
      setState((prev) => ({
        status: "error",
        reports: prev.reports,
        lastFetchedAt: prev.lastFetchedAt,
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
    lastFetchedAt: state.lastFetchedAt,
    refetch: load,
  };
}
```

- [ ] **Step 2: Create `web/src/hooks/useReportById.ts`**

```ts
import { useReports } from "./useReports";

export function useReportById(id: string | undefined) {
  const { reports, loading } = useReports();
  if (!id) return { report: null, loading };
  const report = reports.find((r) => r.id === id) ?? null;
  return { report, loading };
}
```

- [ ] **Step 3: Build to confirm types still compile**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/hooks/useReports.ts web/src/hooks/useReportById.ts
git commit -m "feat(web): useReports exposes lastFetchedAt; add useReportById"
```

---

## Task 9: UI primitives part 1 — Badge, Pill, KbdHint, Skeleton

**Files:**
- Create: `web/src/ui/Badge.tsx`
- Create: `web/src/ui/Pill.tsx`
- Create: `web/src/ui/KbdHint.tsx`
- Create: `web/src/ui/Skeleton.tsx`
- Test: `web/src/ui/Badge.test.tsx`

- [ ] **Step 1: Write the failing Badge test**

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders the html variant with html token classes", () => {
    render(<Badge type="html" />);
    const el = screen.getByText("HTML");
    expect(el.className).toMatch(/bg-html-bg/);
    expect(el.className).toMatch(/text-html-fg/);
  });

  it("renders the md variant with md token classes", () => {
    render(<Badge type="md" />);
    const el = screen.getByText("MD");
    expect(el.className).toMatch(/bg-md-bg/);
    expect(el.className).toMatch(/text-md-fg/);
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/ui/Badge.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement `web/src/ui/Badge.tsx`**

```tsx
type Props = { type: "html" | "md" };

export function Badge({ type }: Props) {
  const base = "inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide";
  const variant =
    type === "html" ? "bg-html-bg text-html-fg" : "bg-md-bg text-md-fg";
  return <span className={`${base} ${variant}`}>{type}</span>;
}
```

- [ ] **Step 4: Implement `web/src/ui/Pill.tsx`**

```tsx
type Props = {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
};

export function Pill({ children, active, onClick }: Props) {
  const base = "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors";
  const state = active
    ? "bg-accent-bg border-accent text-accent"
    : "bg-panel border-border text-muted hover:text-ink";
  return (
    <button type="button" onClick={onClick} className={`${base} ${state}`}>
      {children}
    </button>
  );
}
```

- [ ] **Step 5: Implement `web/src/ui/KbdHint.tsx`**

```tsx
export function KbdHint({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-sm border border-border bg-panel px-1 py-px font-mono text-xs text-muted">
      {children}
    </kbd>
  );
}
```

- [ ] **Step 6: Implement `web/src/ui/Skeleton.tsx`**

```tsx
type Props = { className?: string };

export function Skeleton({ className = "" }: Props) {
  return <div className={`animate-pulse rounded-md bg-border/60 ${className}`} />;
}
```

- [ ] **Step 7: Re-run Badge tests**

```bash
npx vitest run src/ui/Badge.test.tsx
```
Expected: 2 PASS.

- [ ] **Step 8: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/ui/Badge.tsx web/src/ui/Pill.tsx web/src/ui/KbdHint.tsx web/src/ui/Skeleton.tsx web/src/ui/Badge.test.tsx
git commit -m "feat(web): ui primitives — Badge, Pill, KbdHint, Skeleton"
```

---

## Task 10: UI primitives part 2 — Card, Button, Input, EmptyState

**Files:**
- Create: `web/src/ui/Card.tsx`
- Create: `web/src/ui/Button.tsx`
- Create: `web/src/ui/Input.tsx`
- Create: `web/src/ui/EmptyState.tsx`

- [ ] **Step 1: Implement `web/src/ui/Card.tsx`**

```tsx
import type { ReactNode, MouseEventHandler } from "react";

type Props = {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
};

export function Card({ children, onClick, className = "" }: Props) {
  const base = "block rounded-md border border-border bg-panel p-3 text-left";
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} hover:border-accent/50 hover:bg-accent-bg/40 transition-colors ${className}`}
      >
        {children}
      </button>
    );
  }
  return <div className={`${base} ${className}`}>{children}</div>;
}
```

- [ ] **Step 2: Implement `web/src/ui/Button.tsx`**

```tsx
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "default" | "ghost" | "icon";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
};

export function Button({ variant = "default", className = "", children, ...rest }: Props) {
  const base = "inline-flex items-center gap-1.5 rounded-md text-sm transition-colors disabled:opacity-50";
  const variants: Record<Variant, string> = {
    default: "border border-border bg-panel px-2.5 py-1 text-ink hover:bg-accent-bg/50",
    ghost:   "px-2 py-1 text-muted hover:text-ink hover:bg-panel",
    icon:    "h-7 w-7 justify-center text-muted hover:text-ink hover:bg-panel rounded-md",
  };
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
```

- [ ] **Step 3: Implement `web/src/ui/Input.tsx`**

```tsx
import type { InputHTMLAttributes } from "react";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`w-full rounded-md border border-border bg-panel px-2 py-1 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none ${className}`}
    />
  );
}
```

- [ ] **Step 4: Implement `web/src/ui/EmptyState.tsx`**

```tsx
import type { ReactNode } from "react";

type Props = { title: string; hint?: ReactNode };

export function EmptyState({ title, hint }: Props) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-8 text-center">
      <p className="text-base text-muted">{title}</p>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}
```

- [ ] **Step 5: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/ui/Card.tsx web/src/ui/Button.tsx web/src/ui/Input.tsx web/src/ui/EmptyState.tsx
git commit -m "feat(web): ui primitives — Card, Button, Input, EmptyState"
```

---

## Task 11: `NavItem` component

**Files:**
- Create: `web/src/shell/NavItem.tsx`

- [ ] **Step 1: Implement `web/src/shell/NavItem.tsx`**

```tsx
import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type Props = {
  to: string;
  end?: boolean;
  icon: ReactNode;
  label: ReactNode;
  count?: number;
};

export function NavItem({ to, end, icon, label, count }: Props) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          "flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors",
          isActive
            ? "bg-accent-bg text-accent border-l-2 border-accent font-semibold"
            : "text-ink/80 hover:bg-panel hover:text-ink",
        ].join(" ")
      }
    >
      <span className="text-base leading-none">{icon}</span>
      <span className="flex-1 truncate">{label}</span>
      {count != null && (
        <span className="text-xs text-muted">{count}</span>
      )}
    </NavLink>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/shell/NavItem.tsx
git commit -m "feat(web): NavItem with active-state styling"
```

---

## Task 12: `LeftNav` component

The whole left rail: title, search, primary nav, folders, type filters, footer. Active state via `react-router-dom`'s `NavLink`.

**Files:**
- Create: `web/src/shell/LeftNav.tsx`
- Test: `web/src/shell/LeftNav.test.tsx`

- [ ] **Step 1: Write the failing test for active-state on the current route**

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LeftNav } from "./LeftNav";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LeftNav reports={[]} pinnedCount={0} lastFetchedAt={null} collapsed={false} />
    </MemoryRouter>,
  );
}

describe("LeftNav", () => {
  it("marks the All reports link active on /all", () => {
    renderAt("/all");
    const link = screen.getByRole("link", { name: /All reports/i });
    expect(link.className).toMatch(/text-accent/);
  });

  it("marks the Home link active on /", () => {
    renderAt("/");
    const link = screen.getByRole("link", { name: /Home/i });
    expect(link.className).toMatch(/text-accent/);
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/shell/LeftNav.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement `web/src/shell/LeftNav.tsx`**

```tsx
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Report } from "../api";
import { NavItem } from "./NavItem";
import { Input } from "../ui/Input";
import { KbdHint } from "../ui/KbdHint";
import { Pill } from "../ui/Pill";
import { relativeTime } from "../util/time";

type Props = {
  reports: Report[];
  pinnedCount: number;
  lastFetchedAt: number | null;
  collapsed: boolean;
  onOpenPalette?: () => void;
};

export function LeftNav({ reports, pinnedCount, lastFetchedAt, collapsed, onOpenPalette }: Props) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");

  const folders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports) counts.set(r.folder, (counts.get(r.folder) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [reports]);

  const htmlCount = reports.filter((r) => r.type === "html").length;
  const mdCount = reports.length - htmlCount;
  const types = (params.get("type") ?? "").split(",").filter(Boolean);
  const toggleType = (t: "html" | "md") => {
    const next = types.includes(t) ? types.filter((x) => x !== t) : [...types, t];
    const ps = new URLSearchParams(params);
    if (next.length === 0) ps.delete("type");
    else ps.set("type", next.join(","));
    setParams(ps);
  };

  if (collapsed) {
    return (
      <nav className="flex h-full w-12 flex-col items-center gap-2 border-r border-border bg-nav py-3 text-muted">
        <button onClick={() => navigate("/")} title="Home" className="rounded-md p-1.5 hover:bg-panel">🏠</button>
        <button onClick={() => navigate("/all")} title="All reports" className="rounded-md p-1.5 hover:bg-panel">📋</button>
        <button onClick={() => navigate("/pinned")} title="Pinned" className="rounded-md p-1.5 hover:bg-panel">⭐</button>
        <button onClick={onOpenPalette} title="Search ⌘K" className="rounded-md p-1.5 hover:bg-panel">🔍</button>
      </nav>
    );
  }

  return (
    <nav className="flex h-full w-[220px] flex-col border-r border-border bg-nav">
      <div className="px-3 py-3">
        <div className="font-serif text-lg font-semibold tracking-tight">Reports</div>
      </div>

      <div className="px-2 pb-2">
        <button
          type="button"
          onClick={onOpenPalette}
          className="flex w-full items-center justify-between rounded-md border border-border bg-panel px-2 py-1 text-sm text-muted hover:text-ink"
        >
          <span>Search…</span>
          <KbdHint>⌘K</KbdHint>
        </button>
      </div>

      <div className="flex flex-col gap-px px-2">
        <NavItem to="/" end icon="🏠" label="Home" />
        <NavItem to="/all" icon="📋" label="All reports" count={reports.length || undefined} />
        <NavItem to="/pinned" icon="⭐" label="Pinned" count={pinnedCount || undefined} />
        <NavItem to="/recent" icon="🕒" label="Recently viewed" />
      </div>

      {folders.length > 0 && (
        <div className="mt-3 flex min-h-0 flex-col px-2">
          <div className="px-2 py-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">
            Folders
          </div>
          <div className="flex flex-col gap-px overflow-auto">
            {folders.map(([name, count]) => (
              <NavItem
                key={name || "/"}
                to={`/folder/${encodeURIComponent(name)}`}
                icon="📁"
                label={name || "/"}
                count={count}
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 px-4">
        <div className="py-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">
          Filter
        </div>
        <div className="flex gap-1.5 pb-1">
          <Pill active={types.includes("html")} onClick={() => toggleType("html")}>
            HTML <span className="text-muted">{htmlCount}</span>
          </Pill>
          <Pill active={types.includes("md")} onClick={() => toggleType("md")}>
            MD <span className="text-muted">{mdCount}</span>
          </Pill>
        </div>
      </div>

      <div className="mt-auto border-t border-border px-3 py-2 text-xs text-muted">
        {lastFetchedAt
          ? `synced ${relativeTime(lastFetchedAt)}`
          : "syncing…"}
      </div>

      {/* Inline search field is reused by Browse via the q param; keep visible */}
      <div className="border-t border-border px-2 py-2">
        <Input
          value={search}
          onChange={(e) => {
            const v = e.target.value;
            setSearch(v);
            const ps = new URLSearchParams(params);
            if (v) ps.set("q", v); else ps.delete("q");
            setParams(ps);
          }}
          placeholder="Filter list…"
        />
      </div>
    </nav>
  );
}
```

- [ ] **Step 4: Re-run tests**

```bash
npx vitest run src/shell/LeftNav.test.tsx
```
Expected: 2 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/shell/LeftNav.tsx web/src/shell/LeftNav.test.tsx
git commit -m "feat(web): LeftNav — title, search, nav, folders, type filters, footer"
```

---

## Task 13: `AppShell` and routing skeleton

Lay out the shell so subsequent view tasks can plug into the `<Outlet/>`.

**Files:**
- Create: `web/src/shell/AppShell.tsx`

- [ ] **Step 1: Implement `web/src/shell/AppShell.tsx`**

```tsx
import { Outlet, useLocation } from "react-router-dom";
import { LeftNav } from "./LeftNav";
import { useReports } from "../hooks/useReports";
import { usePinned } from "../hooks/usePinned";

type Props = {
  onOpenPalette: () => void;
};

export function AppShell({ onOpenPalette }: Props) {
  const { reports, lastFetchedAt } = useReports();
  const { ids: pinnedIds } = usePinned();
  const { pathname } = useLocation();
  const collapsed = pathname.startsWith("/r/");

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-ink">
      <LeftNav
        reports={reports}
        pinnedCount={pinnedIds.length}
        lastFetchedAt={lastFetchedAt}
        collapsed={collapsed}
        onOpenPalette={onOpenPalette}
      />
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/shell/AppShell.tsx
git commit -m "feat(web): AppShell — LeftNav + Outlet, collapses nav in Focus"
```

---

## Task 14: Move + refactor `HtmlViewer` and `MarkdownViewer` (header extracted)

The header bar (title, path, Pin / Open / Copy / Focus) becomes the shared `ReaderHeader`. The viewers render only the body.

**Files:**
- Move: `web/src/components/HtmlViewer.tsx` → `web/src/views/components/HtmlViewer.tsx`
- Move: `web/src/components/MarkdownViewer.tsx` → `web/src/views/components/MarkdownViewer.tsx`
- Update: prose overrides in `MarkdownViewer`

- [ ] **Step 1: Create `web/src/views/components/HtmlViewer.tsx` with content**

```tsx
import { rawUrl } from "../../api";

export function HtmlViewer({ id }: { id: string }) {
  return (
    <iframe
      src={rawUrl(id)}
      title="report"
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      className="h-full w-full border-0 bg-white"
    />
  );
}
```

- [ ] **Step 2: Create `web/src/views/components/MarkdownViewer.tsx`**

```tsx
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { fetchRawText } from "../../api";
import { Skeleton } from "../../ui/Skeleton";

export function MarkdownViewer({ id }: { id: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(null);
    setError(null);
    fetchRawText(id).then(setText, (e) => setError(String(e)));
  }, [id]);

  if (error) {
    return <div className="p-6 text-accent">Failed to load: {error}</div>;
  }
  if (text === null) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
    );
  }

  return (
    <article
      className="prose prose-sm mx-auto max-w-3xl px-6 py-8
                 prose-headings:font-serif prose-headings:text-ink
                 prose-p:text-ink prose-li:text-ink
                 prose-a:text-accent prose-a:no-underline hover:prose-a:underline
                 prose-code:before:content-none prose-code:after:content-none
                 prose-code:rounded prose-code:bg-panel prose-code:px-1 prose-code:py-0.5
                 prose-pre:bg-panel prose-pre:border prose-pre:border-border
                 prose-blockquote:border-accent prose-blockquote:text-ink/80"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {text}
      </ReactMarkdown>
    </article>
  );
}
```

- [ ] **Step 3: Delete the old viewer files**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git rm web/src/components/HtmlViewer.tsx web/src/components/MarkdownViewer.tsx
```

- [ ] **Step 4: Type-check**

```bash
cd web && npx tsc -b
```
Expected: errors point at the still-present `DetailView.tsx` (which we'll delete in a later task) — that's acceptable for now and gets resolved in Task 22. Keep going.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/components/HtmlViewer.tsx web/src/views/components/MarkdownViewer.tsx
git commit -m "refactor(web): move viewers under views/components; prose token overrides"
```

---

## Task 15: `ReaderHeader` shared header (with tests)

**Files:**
- Create: `web/src/views/components/ReaderHeader.tsx`
- Test: `web/src/views/components/ReaderHeader.test.tsx`

- [ ] **Step 1: Write the failing tests**

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ReaderHeader } from "./ReaderHeader";
import type { Report } from "../../api";

const sample: Report = {
  id: "abc",
  relPath: "weekly/q3.html",
  title: "Q3 Revenue",
  type: "html",
  folder: "weekly",
  mtime: Date.now(),
  sizeBytes: 100,
};

beforeEach(() => localStorage.clear());

describe("ReaderHeader", () => {
  it("renders the title and path", () => {
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.getByText("weekly/q3.html")).toBeInTheDocument();
  });

  it("toggles pin state on click", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    const pin = screen.getByRole("button", { name: /pin/i });
    expect(pin).toHaveAttribute("aria-pressed", "false");
    await user.click(pin);
    expect(pin).toHaveAttribute("aria-pressed", "true");
  });

  it("calls onCopyPath via the clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /copy path/i }));
    expect(writeText).toHaveBeenCalledWith("weekly/q3.html");
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/views/components/ReaderHeader.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement `web/src/views/components/ReaderHeader.tsx`**

```tsx
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import type { Report } from "../../api";
import { rawUrl } from "../../api";
import { usePinned } from "../../hooks/usePinned";
import { Button } from "../../ui/Button";
import { KbdHint } from "../../ui/KbdHint";

type Props = {
  report: Report;
  mode: "browse" | "focus";
};

export function ReaderHeader({ report, mode }: Props) {
  const { isPinned, togglePin } = usePinned();
  const pinned = isPinned(report.id);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const onCopy = async () => {
    await navigator.clipboard.writeText(report.relPath);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const onToggleFocus = () => {
    if (mode === "browse") {
      const from = encodeURIComponent(pathname + search);
      navigate(`/r/${report.id}?from=${from}`);
    } else {
      const params = new URLSearchParams(search);
      const back = params.get("from") ?? "/all";
      navigate(decodeURIComponent(back));
    }
  };

  return (
    <header className="flex items-center gap-3 border-b border-border bg-bg px-4 py-2">
      <h2 className="truncate font-serif text-lg font-semibold text-ink">{report.title}</h2>
      <span className="truncate font-mono text-xs text-muted">{report.relPath}</span>
      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          aria-label="Pin"
          aria-pressed={pinned}
          onClick={() => togglePin(report.id)}
          title={pinned ? "Unpin" : "Pin"}
        >
          {pinned ? "★" : "☆"}
        </Button>
        <a
          href={rawUrl(report.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:bg-panel hover:text-ink"
        >
          ↗ Open
        </a>
        <Button variant="ghost" aria-label="Copy path" onClick={onCopy}>
          {copied ? "Copied" : "⎘ Copy path"}
        </Button>
        <Button variant="ghost" aria-label="Toggle focus" onClick={onToggleFocus}>
          {mode === "focus" ? "↩ Back" : "Focus"} <KbdHint>⌘\</KbdHint>
        </Button>
      </div>
    </header>
  );
}
```

- [ ] **Step 4: Re-run tests**

```bash
npx vitest run src/views/components/ReaderHeader.test.tsx
```
Expected: 3 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/components/ReaderHeader.tsx web/src/views/components/ReaderHeader.test.tsx
git commit -m "feat(web): shared ReaderHeader with Pin / Open / Copy / Focus toggle"
```

---

## Task 16: `ReaderPane` (routes to HTML or MD viewer + handles deleted reports)

**Files:**
- Create: `web/src/views/components/ReaderPane.tsx`

- [ ] **Step 1: Implement `web/src/views/components/ReaderPane.tsx`**

```tsx
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { Report } from "../../api";
import { HtmlViewer } from "./HtmlViewer";
import { MarkdownViewer } from "./MarkdownViewer";
import { ReaderHeader } from "./ReaderHeader";
import { EmptyState } from "../../ui/EmptyState";
import { Button } from "../../ui/Button";
import { useRecentlyViewed } from "../../hooks/useRecentlyViewed";

type Props = {
  report: Report | null;
  loading: boolean;
  mode: "browse" | "focus";
};

export function ReaderPane({ report, loading, mode }: Props) {
  const navigate = useNavigate();
  const { markViewed } = useRecentlyViewed();

  useEffect(() => {
    if (report) markViewed(report.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.id]);

  if (loading && !report) {
    return <EmptyState title="Loading…" />;
  }
  if (!report) {
    return (
      <EmptyState
        title="This report is gone — it may have been deleted"
        hint={<Button onClick={() => navigate("/all")}>Back to all reports</Button>}
      />
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ReaderHeader report={report} mode={mode} />
      <div className="min-h-0 flex-1 overflow-auto">
        {report.type === "html" ? <HtmlViewer id={report.id} /> : <MarkdownViewer id={report.id} />}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: still complains about `App.tsx` referencing the old `DetailView`. Acceptable until Task 22.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/components/ReaderPane.tsx
git commit -m "feat(web): ReaderPane — routes html/md viewers, deleted-report fallback, marks recently viewed"
```

---

## Task 17: `ListPane` (rows with badges, pin, selection)

**Files:**
- Create: `web/src/views/components/ListPane.tsx`

- [ ] **Step 1: Implement `web/src/views/components/ListPane.tsx`**

```tsx
import { useNavigate } from "react-router-dom";
import type { Report } from "../../api";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { usePinned } from "../../hooks/usePinned";
import { relativeTime } from "../../util/time";

type Props = {
  reports: Report[];
  selectedId: string | null;
  scopeLabel: string;
  total: number;
};

export function ListPane({ reports, selectedId, scopeLabel, total }: Props) {
  const navigate = useNavigate();
  const { isPinned, togglePin } = usePinned();

  return (
    <div className="flex h-full flex-col border-r border-border bg-panel">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs text-muted">
        <span>{scopeLabel}</span>
        <span>·</span>
        <span>{reports.length} of {total}</span>
      </div>
      {reports.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted">No matching reports.</div>
      ) : (
        <div className="overflow-auto">
          {reports.map((r) => {
            const active = r.id === selectedId;
            return (
              <div
                key={r.id}
                className={[
                  "flex items-start gap-2 border-b border-border/60 px-3 py-2 cursor-pointer",
                  active ? "bg-accent-bg border-l-2 border-l-accent" : "hover:bg-bg",
                ].join(" ")}
                onClick={() => navigate(`./${r.id}`, { relative: "path" })}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Badge type={r.type} />
                    <span className={`truncate text-sm ${active ? "font-semibold text-ink" : "text-ink"}`}>
                      {r.title}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted">
                    {r.folder || "/"} · {relativeTime(r.mtime)}
                  </div>
                </div>
                <Button
                  variant="icon"
                  aria-label={isPinned(r.id) ? "Unpin" : "Pin"}
                  aria-pressed={isPinned(r.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePin(r.id);
                  }}
                >
                  {isPinned(r.id) ? "★" : "☆"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: same `App.tsx` complaint as before, no new errors.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/components/ListPane.tsx
git commit -m "feat(web): ListPane with badge, pin toggle, selection styling"
```

---

## Task 18: `BrowseView` — wires URL params to filtering and selection

Routes that hit BrowseView:
- `/all` → all reports
- `/folder/:name` → scope to folder
- `/pinned` → only pinned ids
- `/recent` → only recently viewed (in recent order)

Plus a nested `/:id` segment for the selected report.

**Files:**
- Create: `web/src/views/BrowseView.tsx`

- [ ] **Step 1: Implement `web/src/views/BrowseView.tsx`**

```tsx
import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { Report } from "../api";
import { useReports } from "../hooks/useReports";
import { usePinned } from "../hooks/usePinned";
import { useRecentlyViewed } from "../hooks/useRecentlyViewed";
import { ListPane } from "./components/ListPane";
import { ReaderPane } from "./components/ReaderPane";
import { EmptyState } from "../ui/EmptyState";

export type BrowseScope = "all" | "folder" | "pinned" | "recent";

type Props = { scope: BrowseScope };

export function BrowseView({ scope }: Props) {
  const params = useParams<{ name?: string; id?: string }>();
  const [search] = useSearchParams();
  const { reports, loading } = useReports();
  const { ids: pinnedIds } = usePinned();
  const { entries: recent } = useRecentlyViewed();

  const folderName = params.name ? decodeURIComponent(params.name) : null;
  const q = (search.get("q") ?? "").toLowerCase().trim();
  const types = (search.get("type") ?? "").split(",").filter(Boolean) as Array<"html" | "md">;

  const scoped = useMemo(() => {
    let rows: Report[] = reports;
    if (scope === "folder" && folderName != null) rows = rows.filter((r) => r.folder === folderName);
    if (scope === "pinned") {
      const set = new Set(pinnedIds);
      rows = rows.filter((r) => set.has(r.id));
    }
    if (scope === "recent") {
      const order = new Map(recent.map((e, i) => [e.id, i]));
      rows = rows.filter((r) => order.has(r.id))
                 .sort((a, b) => (order.get(a.id)! - order.get(b.id)!));
    }
    if (q) rows = rows.filter((r) =>
      r.title.toLowerCase().includes(q) || r.relPath.toLowerCase().includes(q));
    if (types.length > 0) rows = rows.filter((r) => types.includes(r.type));
    if (scope !== "recent") rows = [...rows].sort((a, b) => b.mtime - a.mtime);
    return rows;
  }, [reports, scope, folderName, q, types, pinnedIds, recent]);

  const selected = scoped.find((r) => r.id === params.id) ?? null;
  const scopeLabel =
    scope === "all"     ? "All reports" :
    scope === "pinned"  ? "Pinned" :
    scope === "recent"  ? "Recently viewed" :
    `Folder: ${folderName ?? ""}`;

  return (
    <div className="grid h-full grid-cols-[280px_1fr] min-h-0">
      <ListPane
        reports={scoped}
        selectedId={params.id ?? null}
        scopeLabel={scopeLabel}
        total={reports.length}
      />
      {params.id ? (
        <ReaderPane report={selected} loading={loading} mode="browse" />
      ) : (
        <EmptyState
          title="Select a report from the list"
          hint="Or press ⌘K to jump to one by name."
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: still only the App.tsx leftover error.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/BrowseView.tsx
git commit -m "feat(web): BrowseView — list+reader split with q/type/folder/pinned/recent scopes"
```

---

## Task 19: `FocusView` — full-width reader

**Files:**
- Create: `web/src/views/FocusView.tsx`

- [ ] **Step 1: Implement `web/src/views/FocusView.tsx`**

```tsx
import { useParams } from "react-router-dom";
import { useReportById } from "../hooks/useReportById";
import { ReaderPane } from "./components/ReaderPane";

export function FocusView() {
  const { id } = useParams<{ id: string }>();
  const { report, loading } = useReportById(id);
  return (
    <div className="h-full min-h-0">
      <ReaderPane report={report} loading={loading} mode="focus" />
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: same App.tsx leftover.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/FocusView.tsx
git commit -m "feat(web): FocusView — full-width reader with collapsed nav"
```

---

## Task 20: `HomeView` — Recent strip + folder grid

**Files:**
- Create: `web/src/views/HomeView.tsx`

- [ ] **Step 1: Implement `web/src/views/HomeView.tsx`**

```tsx
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { Report } from "../api";
import { useReports } from "../hooks/useReports";
import { useRecentlyViewed } from "../hooks/useRecentlyViewed";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";
import { relativeTime } from "../util/time";

const RECENT_CARDS = 6;

export function HomeView() {
  const { reports } = useReports();
  const { entries: recent } = useRecentlyViewed();
  const navigate = useNavigate();

  const recentCards = useMemo(() => {
    const byId = new Map(reports.map((r) => [r.id, r]));
    return recent
      .map((e) => byId.get(e.id))
      .filter((r): r is Report => Boolean(r))
      .slice(0, RECENT_CARDS);
  }, [recent, reports]);

  const folderSummaries = useMemo(() => {
    const map = new Map<string, { count: number; latest: number }>();
    for (const r of reports) {
      const cur = map.get(r.folder) ?? { count: 0, latest: 0 };
      cur.count += 1;
      cur.latest = Math.max(cur.latest, r.mtime);
      map.set(r.folder, cur);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b));
  }, [reports]);

  if (reports.length === 0) {
    return <EmptyState title="No reports yet" hint="Drop HTML or Markdown files into your reports root." />;
  }

  return (
    <div className="h-full overflow-auto bg-bg p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-baseline justify-between">
          <h1 className="font-serif text-2xl font-semibold text-ink">Welcome back</h1>
          <p className="text-sm text-muted">{reports.length} reports</p>
        </div>

        {recentCards.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Recent</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentCards.map((r) => (
                <Card key={r.id} onClick={() => navigate(`/r/${r.id}?from=/`)}>
                  <Badge type={r.type} />
                  <div className="mt-2 truncate font-semibold text-ink">{r.title}</div>
                  <div className="mt-0.5 truncate text-xs text-muted">
                    {r.folder || "/"} · {relativeTime(r.mtime)}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Browse by folder
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {folderSummaries.map(([name, { count, latest }]) => (
              <Card
                key={name || "/"}
                onClick={() => navigate(`/folder/${encodeURIComponent(name)}`)}
              >
                <div className="text-lg">📁</div>
                <div className="mt-1 truncate font-semibold text-ink">{name || "/"}</div>
                <div className="mt-0.5 truncate text-xs text-muted">
                  {count} report{count === 1 ? "" : "s"} · updated {relativeTime(latest)}
                </div>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: same App.tsx leftover.

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/views/HomeView.tsx
git commit -m "feat(web): HomeView — Recent strip + folder grid"
```

---

## Task 21: `CommandPalette` (TDD)

**Files:**
- Create: `web/src/palette/CommandPalette.tsx`
- Test: `web/src/palette/CommandPalette.test.tsx`

- [ ] **Step 1: Write the failing tests**

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CommandPalette } from "./CommandPalette";
import type { Report } from "../api";

const reports: Report[] = [
  { id: "a", relPath: "weekly/q3-revenue.html", title: "Q3 Revenue", type: "html", folder: "weekly", mtime: 0, sizeBytes: 0 },
  { id: "b", relPath: "customers/feedback.md", title: "Customer Feedback", type: "md", folder: "customers", mtime: 0, sizeBytes: 0 },
  { id: "c", relPath: "ops/pipeline.html", title: "Pipeline Health", type: "html", folder: "ops", mtime: 0, sizeBytes: 0 },
];

function renderOpen(onSelect = vi.fn(), onClose = vi.fn()) {
  return {
    onSelect, onClose,
    ...render(
      <MemoryRouter>
        <CommandPalette open={true} reports={reports} onSelect={onSelect} onClose={onClose} />
      </MemoryRouter>,
    ),
  };
}

describe("CommandPalette", () => {
  it("renders all reports when query is empty", () => {
    renderOpen();
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.getByText("Customer Feedback")).toBeInTheDocument();
    expect(screen.getByText("Pipeline Health")).toBeInTheDocument();
  });

  it("filters by fuzzy match", async () => {
    const user = userEvent.setup();
    renderOpen();
    await user.type(screen.getByRole("textbox"), "rev");
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.queryByText("Pipeline Health")).not.toBeInTheDocument();
  });

  it("calls onSelect with the highlighted report when Enter is pressed", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderOpen();
    await user.type(screen.getByRole("textbox"), "feed");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(reports[1]);
  });

  it("calls onClose when Esc is pressed", async () => {
    const user = userEvent.setup();
    const { onClose } = renderOpen();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("moves selection with arrow keys", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderOpen();
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(reports[1]);
  });
});
```

- [ ] **Step 2: Run — expect failure**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/palette/CommandPalette.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement `web/src/palette/CommandPalette.tsx`**

```tsx
import { useEffect, useMemo, useRef, useState } from "react";
import type { Report } from "../api";
import { fuzzyScore } from "../util/fuzzy";
import { Badge } from "../ui/Badge";

type Props = {
  open: boolean;
  reports: Report[];
  onSelect: (report: Report) => void;
  onClose: () => void;
};

export function CommandPalette({ open, reports, onSelect, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const matches = useMemo(() => {
    return reports
      .map((r) => ({ r, score: fuzzyScore(query, `${r.title} ${r.relPath}`) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map(({ r }) => r);
  }, [reports, query]);

  useEffect(() => {
    if (active >= matches.length) setActive(0);
  }, [matches.length, active]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); return; }
    if (e.key === "ArrowUp")   { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      const pick = matches[active];
      if (pick) onSelect(pick);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[15vh]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-md border border-border bg-panel shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          role="textbox"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search reports…"
          className="w-full border-b border-border bg-bg px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none"
        />
        <ul className="max-h-[50vh] overflow-auto">
          {matches.length === 0 ? (
            <li className="p-4 text-center text-sm text-muted">No matches.</li>
          ) : (
            matches.map((r, i) => (
              <li
                key={r.id}
                onMouseEnter={() => setActive(i)}
                onClick={() => onSelect(r)}
                className={[
                  "flex cursor-pointer items-center gap-2 px-3 py-2 text-sm",
                  i === active ? "bg-accent-bg text-ink" : "text-ink/90",
                ].join(" ")}
              >
                <Badge type={r.type} />
                <span className="truncate font-medium">{r.title}</span>
                <span className="ml-auto truncate font-mono text-xs text-muted">{r.relPath}</span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Re-run tests**

```bash
npx vitest run src/palette/CommandPalette.test.tsx
```
Expected: 5 PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/palette/CommandPalette.tsx web/src/palette/CommandPalette.test.tsx
git commit -m "feat(web): CommandPalette — fuzzy search, keyboard nav, modal"
```

---

## Task 22: Replace `App.tsx` with router and wire global hotkeys; delete retired components

**Files:**
- Replace: `web/src/App.tsx`
- Delete: `web/src/components/ReportList.tsx`
- Delete: `web/src/components/ReportRow.tsx`
- Delete: `web/src/components/DetailView.tsx`

- [ ] **Step 1: Replace `web/src/App.tsx`**

```tsx
import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { AppShell } from "./shell/AppShell";
import { HomeView } from "./views/HomeView";
import { BrowseView } from "./views/BrowseView";
import { FocusView } from "./views/FocusView";
import { CommandPalette } from "./palette/CommandPalette";
import { useReports } from "./hooks/useReports";

function ShellWithHotkeys() {
  const navigate = useNavigate();
  const location = useLocation();
  const { reports } = useReports();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (meta && e.key === "\\") {
        e.preventDefault();
        const m = location.pathname.match(/^\/r\/([^/]+)/);
        if (m) {
          // Focus → Browse: use ?from or default
          const params = new URLSearchParams(location.search);
          const back = params.get("from") ?? "/all";
          navigate(decodeURIComponent(back));
        } else {
          // Browse (or anywhere with a selected report) → Focus
          const browseMatch = location.pathname.match(/^\/(?:all|pinned|recent|folder\/[^/]+)\/([^/]+)$/);
          if (browseMatch) {
            const id = browseMatch[1];
            const from = encodeURIComponent(location.pathname.replace(/\/[^/]+$/, "") + location.search);
            navigate(`/r/${id}?from=${from}`);
          }
        }
        return;
      }
      if (e.key === "Escape" && location.pathname.startsWith("/r/")) {
        e.preventDefault();
        const params = new URLSearchParams(location.search);
        const back = params.get("from") ?? "/all";
        navigate(decodeURIComponent(back));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, location.pathname, location.search]);

  return (
    <>
      <AppShell onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette
        open={paletteOpen}
        reports={reports}
        onClose={() => setPaletteOpen(false)}
        onSelect={(r) => {
          setPaletteOpen(false);
          // open in current mode: if already in Focus, stay in Focus; else into current Browse scope
          if (location.pathname.startsWith("/r/")) {
            navigate(`/r/${r.id}`);
          } else {
            const base = location.pathname.replace(/\/[^/]+$/, "") || "/all";
            navigate(`${base}/${r.id}`);
          }
        }}
      />
    </>
  );
}

export default function App() {
  return (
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
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

> Note: `<Route element={<ShellWithHotkeys />}>` wraps children, but `ShellWithHotkeys` renders the `AppShell` (which contains the `<Outlet/>`). React Router 6 supports this nested layout pattern.

- [ ] **Step 2: Delete the retired components**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git rm web/src/components/ReportList.tsx web/src/components/ReportRow.tsx web/src/components/DetailView.tsx
rmdir web/src/components 2>/dev/null || true
```

- [ ] **Step 3: Build to confirm everything compiles**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx tsc -b
```
Expected: exits 0.

- [ ] **Step 4: Run the full test suite**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
npm test
```
Expected: server tests pass; web tests pass (Badge, LeftNav, ReaderHeader, CommandPalette, fuzzy, useLocalStorageState, usePinned, useRecentlyViewed). All green.

- [ ] **Step 5: Commit**

```bash
git add web/src/App.tsx web/src/components
git commit -m "feat(web): router + global hotkeys; remove retired components"
```

---

## Task 23: Routing integration test

Confirm the most important navigation paths work end-to-end. We mock `fetch` so we don't depend on a running backend.

**Files:**
- Create: `web/src/App.integration.test.tsx`

- [ ] **Step 1: Write the integration test**

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const sampleReports = [
  { id: "a", relPath: "weekly/q3.html", title: "Q3 Revenue", type: "html", folder: "weekly", mtime: Date.now(), sizeBytes: 1 },
  { id: "b", relPath: "customers/fb.md", title: "Customer Feedback", type: "md", folder: "customers", mtime: Date.now(), sizeBytes: 1 },
];

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, "", "/");
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/reports")) {
      return new Response(JSON.stringify(sampleReports), { status: 200 });
    }
    return new Response("# hello\n", { status: 200 });
  }));
});

describe("App routing", () => {
  it("navigates Home → All → Focus → Esc back", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Home loaded
    await screen.findByText(/Welcome back/i);

    // Click "All reports" in nav
    await user.click(screen.getByRole("link", { name: /All reports/i }));
    await screen.findByText("Q3 Revenue");

    // Click the row → enters Browse with /:id
    await user.click(screen.getByText("Q3 Revenue"));
    expect(window.location.pathname).toMatch(/^\/all\/a$/);

    // Press ⌘\ to enter Focus
    await user.keyboard("{Meta>}\\{/Meta}");
    expect(window.location.pathname).toBe("/r/a");

    // Esc returns to Browse
    await user.keyboard("{Escape}");
    expect(window.location.pathname).toMatch(/^\/all/);
  });
});
```

- [ ] **Step 2: Run the test**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader/web
npx vitest run src/App.integration.test.tsx
```
Expected: PASS. If the `⌘\` keystroke doesn't simulate cleanly under jsdom, swap `{Meta>}\\{/Meta}` for `{Control>}\\{/Control}` (the global handler accepts either `metaKey` or `ctrlKey`).

- [ ] **Step 3: Commit**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git add web/src/App.integration.test.tsx
git commit -m "test(web): routing integration — Home → All → Focus → Esc back"
```

---

## Task 24: Manual smoke test in the browser

Per the spec, this is UI-heavy — never claim done without a real browser pass.

- [ ] **Step 1: Start backend and frontend**

```bash
# pick or create a directory with at least 1 .html and 1 .md report
cd /Users/ryan/workspace/tools/ai-report-reader
npm run dev:server -- --root /path/to/reports
# in a second terminal:
npm run dev:web
```
Open `http://localhost:5173`.

- [ ] **Step 2: Walk the smoke checklist**

For each item below, verify in the browser. Note anything that fails — do not check it off until fixed.

- [ ] `/` renders Home: "Welcome back", Recent strip (empty if first run), folder grid
- [ ] Clicking a folder card navigates to `/folder/<name>` with the list pane populated
- [ ] Clicking a row in the list opens the reader on the right; URL becomes `/folder/<name>/<id>`
- [ ] Reader header shows serif title, mono path, Pin / Open / Copy path / Focus buttons
- [ ] Click Pin — the row's star fills; reload the page — pin persists
- [ ] `/pinned` shows only pinned reports; un-pin one — it disappears
- [ ] Open a report; navigate elsewhere; reopen the same report — it appears in `/recent` and on the Home Recent strip
- [ ] After opening 11+ different reports, `/recent` shows exactly 10
- [ ] HTML reports render inside the iframe; check DevTools that `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` is present
- [ ] Markdown reports render with cream-aware prose (headings serif, links accent, code on panel)
- [ ] Press ⌘K — palette opens; type a few chars — list filters; ↓↓ Enter opens that report
- [ ] Press ⌘\\ in Browse with a report selected — switches to Focus (URL is `/r/:id`)
- [ ] Press ⌘\\ in Focus — returns to the originating Browse view (sidebar list visible)
- [ ] Press Esc in Focus — same as ⌘\\ back
- [ ] Press Esc with the palette open — palette closes; nothing else happens
- [ ] Toggle system dark mode — colors swap on every surface (no `slate-*` leftovers)
- [ ] In the type filter, click HTML — only HTML rows show; URL has `?type=html`. Click MD too — both show; URL has `?type=html,md`
- [ ] Type into "Filter list…" in the left nav — list filters; URL has `?q=…`; refresh the page → filter persists
- [ ] Delete a report from disk while open in the reader → after a beat, the reader switches to "This report is gone" with a back button
- [ ] Add a new file to disk → it appears in the list within ~1s without refresh

- [ ] **Step 3: Once the checklist is clean, do a final commit (if anything was tweaked) and stop**

```bash
cd /Users/ryan/workspace/tools/ai-report-reader
git status
# if there are tweaks, commit them with a fix(...) message
```

---

## Self-review (after writing the plan)

**Spec coverage check:** every section of the spec maps to a task —

- IA + modes + routes → Tasks 11–13, 17–22
- Visual design system (palette, fonts, scale) → Task 3
- Features (palette, pinned, recent, dashboard, type filter, folders, search, focus, live updates) → Tasks 5–7, 9, 12, 17, 20, 21, 22
- Reader behavior (HTML iframe, MD prose, shared header, deleted-report fallback, mark recent, scroll preserve) → Tasks 14–16, 19. Note: scroll-preserve across mode toggle is implicit (the iframe/article is in a separate component tree per route, so refresh-then-scroll-back is acceptable; the spec's "preserves scroll" is best-effort and verified manually in Task 24).
- State / data flow / routing → Tasks 4–8, 12, 17–22
- Tech approach (router, fuzzy util, file layout, retired components) → Tasks 1, 4, 14, 22
- Testing — unit hooks + util → Tasks 4–7; component (Badge, LeftNav, ReaderHeader, CommandPalette) → Tasks 9, 12, 15, 21; integration → Task 23; manual smoke → Task 24
- Migration → tasks operate directly on `web/src/`; backend untouched; smoke step verifies build/run unchanged

**Placeholder scan:** searched for `TBD`, `TODO`, `implement later`, `add validation`, "similar to". None remain.

**Type consistency:** `Report` matches the existing API definition. `RecentEntry` defined where used. `togglePin(id)` / `isPinned(id)` consistent across `usePinned`, `ListPane`, `ReaderHeader`. `markViewed(id)` consistent across hook and `ReaderPane`. `BrowseScope` exported and consumed in `App.tsx`'s route configuration.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-15-ui-ux-redesign.md`. Two execution options:

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
