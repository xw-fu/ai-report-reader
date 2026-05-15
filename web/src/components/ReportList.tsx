import { useEffect, useMemo, useState } from "react";
import type { Report } from "../api";
import { ReportRow } from "./ReportRow";

type SortKey = "mtime" | "title" | "folder";
type TypeFilter = "all" | "html" | "md";

type Props = {
  reports: Report[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelect: (id: string) => void;
};

export function ReportList({ reports, loading, error, onRefresh, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("mtime");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [folderFilter, setFolderFilter] = useState<Set<string>>(new Set());

  // debounce search 150ms
  useDebouncedEffect(() => setDebouncedSearch(search), [search], 150);

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const r of reports) set.add(r.folder);
    return [...set].sort();
  }, [reports]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let rows = reports;
    if (q) {
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.relPath.toLowerCase().includes(q),
      );
    }
    if (typeFilter !== "all") {
      rows = rows.filter((r) => r.type === typeFilter);
    }
    if (folderFilter.size > 0) {
      rows = rows.filter((r) => folderFilter.has(r.folder));
    }
    rows = [...rows];
    if (sort === "mtime") rows.sort((a, b) => b.mtime - a.mtime);
    else if (sort === "title") rows.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "folder") rows.sort((a, b) => a.folder.localeCompare(b.folder));
    return rows;
  }, [reports, debouncedSearch, typeFilter, folderFilter, sort]);

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or path…"
          className="min-w-[14rem] flex-1 rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All types</option>
          <option value="html">HTML</option>
          <option value="md">MD</option>
        </select>
        <FolderFilter folders={folders} value={folderFilter} onChange={setFolderFilter} />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="mtime">Sort: modified</option>
          <option value="title">Sort: title</option>
          <option value="folder">Sort: folder</option>
        </select>
        <button
          onClick={onRefresh}
          className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Refresh
        </button>
        <span className="ml-auto text-sm text-slate-500 dark:text-slate-400">
          {filtered.length} / {reports.length}
        </span>
      </div>

      {loading && reports.length === 0 ? (
        <div className="p-6 text-slate-500">Loading…</div>
      ) : error ? (
        <div className="p-6 text-red-600">Error: {error}</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-slate-500">No reports match.</div>
      ) : (
        <div>
          {filtered.map((r) => (
            <ReportRow key={r.id} report={r} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}

function FolderFilter({
  folders,
  value,
  onChange,
}: {
  folders: string[];
  value: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  if (folders.length <= 1) return null;
  return (
    <details className="relative">
      <summary className="cursor-pointer rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-700">
        Folders ({value.size || "all"})
      </summary>
      <div className="absolute z-10 mt-1 max-h-64 w-64 overflow-auto rounded border border-slate-300 bg-white p-2 shadow dark:border-slate-700 dark:bg-slate-800">
        {folders.map((f) => (
          <label key={f} className="flex items-center gap-2 px-1 py-0.5 text-sm">
            <input
              type="checkbox"
              checked={value.has(f)}
              onChange={(e) => {
                const next = new Set(value);
                if (e.target.checked) next.add(f);
                else next.delete(f);
                onChange(next);
              }}
            />
            <span className="truncate">{f || "/"}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

function useDebouncedEffect(fn: () => void, deps: unknown[], delay: number) {
  useEffect(() => {
    const t = setTimeout(fn, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
