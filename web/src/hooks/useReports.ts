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
