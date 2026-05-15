import type { Report } from "../api";
import { relativeTime } from "../util/time";

type Props = {
  report: Report;
  onSelect: (id: string) => void;
};

export function ReportRow({ report, onSelect }: Props) {
  return (
    <button
      onClick={() => onSelect(report.id)}
      className="grid w-full grid-cols-[auto_1fr_auto_auto] items-center gap-3 border-b border-slate-200 px-3 py-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
    >
      <span
        className={
          "rounded px-1.5 py-0.5 text-xs font-medium uppercase " +
          (report.type === "html"
            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200"
            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200")
        }
      >
        {report.type}
      </span>
      <span className="truncate font-medium">{report.title}</span>
      <span className="truncate text-sm text-slate-500 dark:text-slate-400">
        {report.folder || "/"}
      </span>
      <span className="text-sm text-slate-500 dark:text-slate-400">
        {relativeTime(report.mtime)}
      </span>
    </button>
  );
}
