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
