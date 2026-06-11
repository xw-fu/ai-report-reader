import { useState, useEffect, useCallback } from "react";
import { getSources, addSource, deleteSource, updateSource, Source, SourceInput } from "../api";

type State =
  | { status: "loading"; sources: Source[]; lastFetchedAt: number | null }
  | { status: "ready"; sources: Source[]; lastFetchedAt: number }
  | { status: "error"; sources: Source[]; lastFetchedAt: number | null; error: string };

export function useSources() {
  const [state, setState] = useState<State>({
    status: "loading",
    sources: [],
    lastFetchedAt: null,
  });

  const load = useCallback(async () => {
    try {
      const sources = await getSources();
      setState({ status: "ready", sources, lastFetchedAt: Date.now() });
    } catch (e) {
      setState((prev) => ({
        status: "error",
        sources: prev.sources,
        lastFetchedAt: prev.lastFetchedAt,
        error: e instanceof Error ? e.message : String(e),
      }));
    }
  }, []);

  useEffect(() => {
    void load();
    // Unlike useReports, sources do NOT poll because they are user-managed:
    // sources only change when explicitly added/removed/updated via UI actions,
    // not automatically by a backend watcher.
  }, [load]);

  const add = useCallback(async (input: SourceInput) => {
    const source = await addSource(input);
    setState((prev) => ({
      ...prev,
      sources: [...prev.sources, source],
    }));
    return source;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteSource(id);
    setState((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== id),
    }));
  }, []);

  const update = useCallback(async (id: string, updates: Partial<Pick<Source, "label" | "watch">>) => {
    const updated = await updateSource(id, updates);
    setState((prev) => ({
      ...prev,
      sources: prev.sources.map((s) => (s.id === id ? updated : s)),
    }));
    return updated;
  }, []);

  return {
    sources: state.sources,
    loading: state.status === "loading",
    error: state.status === "error" ? state.error : null,
    lastFetchedAt: state.lastFetchedAt,
    refetch: load,
    add,
    remove,
    update,
  };
}
