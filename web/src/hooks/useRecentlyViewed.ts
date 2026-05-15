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
