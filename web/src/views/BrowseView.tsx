import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { Report } from "../api";
import { useReports } from "../hooks/useReports";
import { usePinned } from "../hooks/usePinned";
import { useRecentlyViewed } from "../hooks/useRecentlyViewed";
import { useSelectedSource } from "../App";
import { ListPane } from "./components/ListPane";
import { ReaderPane } from "./components/ReaderPane";
import { EmptyState } from "../ui/EmptyState";

export type BrowseScope = "all" | "folder" | "pinned" | "recent";

type Props = { scope: BrowseScope };

export function BrowseView({ scope }: Props) {
  const params = useParams<{ name?: string; id?: string }>();
  const [search] = useSearchParams();
  const { selectedSourceId } = useSelectedSource();
  const { reports, loading } = useReports(selectedSourceId);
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
  const basePath =
    scope === "folder" && folderName != null ? `/folder/${encodeURIComponent(folderName)}` :
    scope === "pinned" ? "/pinned" :
    scope === "recent" ? "/recent" :
    "/all";

  return (
    <div className="grid h-full grid-cols-[280px_minmax(0,1fr)] grid-rows-1 min-h-0">
      <ListPane
        reports={scoped}
        selectedId={params.id ?? null}
        scopeLabel={scopeLabel}
        total={reports.length}
        basePath={basePath}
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
