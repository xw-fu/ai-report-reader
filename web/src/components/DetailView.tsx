import { useEffect, useState } from "react";
import type { Report } from "../api";
import { rawUrl } from "../api";
import { HtmlViewer } from "./HtmlViewer";
import { MarkdownViewer } from "./MarkdownViewer";

type Props = {
  report: Report;
  onBack: () => void;
};

export function DetailView({ report, onBack }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  return (
    <div className="flex h-screen flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
        <button
          onClick={onBack}
          className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          ← Back
        </button>
        <h2 className="truncate text-lg font-medium">{report.title}</h2>
        <span className="ml-2 truncate text-sm text-slate-500 dark:text-slate-400">
          {report.relPath}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(report.relPath);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {copied ? "Copied" : "Copy path"}
          </button>
          <a
            href={rawUrl(report.id)}
            target="_blank"
            rel="noreferrer"
            className="rounded border border-slate-300 px-2 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Open in new tab
          </a>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {report.type === "html" ? (
          <HtmlViewer id={report.id} />
        ) : (
          <MarkdownViewer id={report.id} />
        )}
      </div>
    </div>
  );
}
