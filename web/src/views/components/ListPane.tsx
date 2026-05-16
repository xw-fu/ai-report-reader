import { useNavigate } from "react-router-dom";
import type { Report } from "../../api";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { usePinned } from "../../hooks/usePinned";
import { relativeTime } from "../../util/time";

type Props = {
  reports: Report[];
  selectedId: string | null;
  scopeLabel: string;
  total: number;
  basePath: string;
};

export function ListPane({ reports, selectedId, scopeLabel, total, basePath }: Props) {
  const navigate = useNavigate();
  const { isPinned, togglePin } = usePinned();

  return (
    <div className="flex h-full flex-col border-r border-border bg-panel">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs text-muted">
        <span>{scopeLabel}</span>
        <span>·</span>
        <span>{reports.length} of {total}</span>
      </div>
      {reports.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted">No matching reports.</div>
      ) : (
        <div className="overflow-auto">
          {reports.map((r) => {
            const active = r.id === selectedId;
            return (
              <div
                key={r.id}
                className={[
                  "flex items-start gap-2 border-b border-border/60 px-3 py-2 cursor-pointer",
                  active ? "bg-accent-bg border-l-2 border-l-accent" : "hover:bg-bg",
                ].join(" ")}
                onClick={() => navigate(`${basePath}/${r.id}`)}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Badge type={r.type} />
                    <span className={`truncate text-sm ${active ? "font-semibold text-ink" : "text-ink"}`}>
                      {r.title}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted">
                    {r.folder || "/"} · {relativeTime(r.mtime)}
                  </div>
                </div>
                <Button
                  variant="icon"
                  aria-label={isPinned(r.id) ? "Unpin" : "Pin"}
                  aria-pressed={isPinned(r.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePin(r.id);
                  }}
                >
                  {isPinned(r.id) ? "★" : "☆"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
