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
