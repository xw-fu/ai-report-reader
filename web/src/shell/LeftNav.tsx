import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Report } from "../api";
import { NavItem } from "./NavItem";
import { Input } from "../ui/Input";
import { KbdHint } from "../ui/KbdHint";
import { Pill } from "../ui/Pill";
import { relativeTime } from "../util/time";

type Props = {
  reports: Report[];
  pinnedCount: number;
  lastFetchedAt: number | null;
  collapsed: boolean;
  onOpenPalette?: () => void;
  bare?: boolean;
};

export function LeftNav({ reports, pinnedCount, lastFetchedAt, collapsed, onOpenPalette, bare = false }: Props) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");

  const folders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports) counts.set(r.folder, (counts.get(r.folder) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [reports]);

  const htmlCount = reports.filter((r) => r.type === "html").length;
  const mdCount = reports.length - htmlCount;
  const types = (params.get("type") ?? "").split(",").filter(Boolean);
  const toggleType = (t: "html" | "md") => {
    const next = types.includes(t) ? types.filter((x) => x !== t) : [...types, t];
    const ps = new URLSearchParams(params);
    if (next.length === 0) ps.delete("type");
    else ps.set("type", next.join(","));
    setParams(ps);
  };

  if (collapsed) {
    return (
      <nav className="flex h-full w-12 flex-col items-center gap-2 border-r border-border bg-nav py-3 text-muted">
        <button onClick={() => navigate("/")} title="Home" className="rounded-md p-1.5 hover:bg-panel">🏠</button>
        <button onClick={() => navigate("/all")} title="All reports" className="rounded-md p-1.5 hover:bg-panel">📋</button>
        <button onClick={() => navigate("/pinned")} title="Pinned" className="rounded-md p-1.5 hover:bg-panel">⭐</button>
        <button onClick={onOpenPalette} title="Search ⌘K" className="rounded-md p-1.5 hover:bg-panel">🔍</button>
      </nav>
    );
  }

  const content = (
    <>
      <div className="px-3 py-3">
        <div className="font-serif text-lg font-semibold tracking-tight">Reports</div>
      </div>

      <div className="px-2 pb-2">
        <button
          type="button"
          onClick={onOpenPalette}
          className="flex w-full items-center justify-between rounded-md border border-border bg-panel px-2 py-1 text-sm text-muted hover:text-ink"
        >
          <span>Search…</span>
          <KbdHint>⌘K</KbdHint>
        </button>
      </div>

      <div className="flex flex-col gap-px px-2">
        <NavItem to="/" end icon="🏠" label="Home" />
        <NavItem to="/all" icon="📋" label="All reports" count={reports.length || undefined} />
        <NavItem to="/pinned" icon="⭐" label="Pinned" count={pinnedCount || undefined} />
        <NavItem to="/recent" icon="🕒" label="Recently viewed" />
      </div>

      {folders.length > 0 && (
        <div className="mt-3 flex min-h-0 flex-col px-2">
          <div className="px-2 py-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">
            Folders
          </div>
          <div className="flex flex-col gap-px overflow-auto">
            {folders.map(([name, count]) => (
              <NavItem
                key={name || "/"}
                to={name ? `/folder/${encodeURIComponent(name)}` : "/all"}
                icon="📁"
                label={name || "/"}
                count={count}
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 px-4">
        <div className="py-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">
          Filter
        </div>
        <div className="flex gap-1.5 pb-1">
          <Pill active={types.includes("html")} onClick={() => toggleType("html")}>
            HTML <span className="text-muted">{htmlCount}</span>
          </Pill>
          <Pill active={types.includes("md")} onClick={() => toggleType("md")}>
            MD <span className="text-muted">{mdCount}</span>
          </Pill>
        </div>
      </div>

      <div className="mt-auto border-t border-border px-3 py-2 text-xs text-muted">
        {lastFetchedAt
          ? `synced ${relativeTime(lastFetchedAt)}`
          : "syncing…"}
      </div>

      {/* Inline search field is reused by Browse via the q param; keep visible */}
      <div className="border-t border-border px-2 py-2">
        <Input
          value={search}
          onChange={(e) => {
            const v = e.target.value;
            setSearch(v);
            const ps = new URLSearchParams(params);
            if (v) ps.set("q", v); else ps.delete("q");
            setParams(ps);
          }}
          placeholder="Filter list…"
        />
      </div>
    </>
  );

  if (bare) {
    return content;
  }

  return (
    <nav className="flex h-full w-[220px] flex-col border-r border-border bg-nav">
      {content}
    </nav>
  );
}
