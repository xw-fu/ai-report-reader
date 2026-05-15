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
