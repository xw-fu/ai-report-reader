import { Outlet, useLocation, Link } from "react-router-dom";
import { LeftNav } from "./LeftNav";
import { useReports } from "../hooks/useReports";
import { usePinned } from "../hooks/usePinned";
import { useSources } from "../hooks/useSources";
import { SourceSelector } from "../ui/SourceSelector";
import { useSelectedSource } from "../App";

type Props = {
  onOpenPalette: () => void;
};

export function AppShell({ onOpenPalette }: Props) {
  const { selectedSourceId, setSelectedSourceId } = useSelectedSource();
  const { sources } = useSources();
  const { reports, lastFetchedAt } = useReports(selectedSourceId);
  const { ids: pinnedIds } = usePinned();
  const { pathname } = useLocation();
  const collapsed = pathname.startsWith("/r/");

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-ink">
      {collapsed ? (
        <LeftNav
          reports={reports}
          pinnedCount={pinnedIds.length}
          lastFetchedAt={lastFetchedAt}
          collapsed={collapsed}
          onOpenPalette={onOpenPalette}
        />
      ) : (
        <div className="flex h-full w-[220px] flex-col border-r border-border bg-nav">
          <SourceSelector
            sources={sources}
            selectedId={selectedSourceId}
            onChange={setSelectedSourceId}
          />
          <LeftNav
            reports={reports}
            pinnedCount={pinnedIds.length}
            lastFetchedAt={lastFetchedAt}
            collapsed={false}
            onOpenPalette={onOpenPalette}
            bare
          />
          <div className="border-t border-border">
            <Link
              to="/settings"
              className={`block px-3 py-2 text-sm hover:bg-panel ${
                pathname === "/settings"
                  ? "bg-panel text-ink"
                  : "text-muted"
              }`}
            >
              Settings
            </Link>
          </div>
        </div>
      )}
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
