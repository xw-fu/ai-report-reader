import { useCallback, useEffect, useState } from "react";
import { type Report } from "../api";

type State =
  | { status: "loading"; reports: Report[]; lastFetchedAt: number | null }
  | { status: "ready"; reports: Report[]; lastFetchedAt: number }
  | { status: "error"; reports: Report[]; lastFetchedAt: number | null; error: string };

export function useReports(sourceId?: string | null) {
  const [state, setState] = useState<State>({
    status: "loading",
    reports: [],
    lastFetchedAt: null,
  });

  const load = useCallback(async () => {
    try {
      const url = sourceId ? `/api/reports?source=${sourceId}` : "/api/reports";
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data = await res.json();
      setState({ status: "ready", reports: data.reports || data, lastFetchedAt: Date.now() });
    } catch (e) {
      setState((prev) => ({
        status: "error",
        reports: prev.reports,
        lastFetchedAt: prev.lastFetchedAt,
        error: e instanceof Error ? e.message : String(e),
      }));
    }
  }, [sourceId]);

  useEffect(() => {
    void load();
    // Poll the index so files added/removed/renamed by the backend watcher
    // surface in the UI without a manual reload. Backend watcher debounces at
    // ~1s, so 5s here picks up changes within roughly 6s worst case while
    // keeping the request rate trivial.
    const id = setInterval(() => void load(), 5000);
    return () => clearInterval(id);
  }, [load]);

  return {
    reports: state.reports,
    loading: state.status === "loading",
    error: state.status === "error" ? state.error : null,
    lastFetchedAt: state.lastFetchedAt,
    refetch: load,
  };
}
