import { useCallback, useEffect, useState } from "react";
import { fetchReports, type Report } from "../api";

type State =
  | { status: "loading"; reports: Report[] }
  | { status: "ready"; reports: Report[] }
  | { status: "error"; reports: Report[]; error: string };

export function useReports() {
  const [state, setState] = useState<State>({ status: "loading", reports: [] });

  const load = useCallback(async () => {
    try {
      const reports = await fetchReports();
      setState({ status: "ready", reports });
    } catch (e) {
      setState((prev) => ({
        status: "error",
        reports: prev.reports,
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
    refetch: load,
  };
}
