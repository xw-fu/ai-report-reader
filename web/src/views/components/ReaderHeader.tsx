import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import type { Report } from "../../api";
import { rawUrl } from "../../api";
import { usePinned } from "../../hooks/usePinned";
import { Button } from "../../ui/Button";
import { KbdHint } from "../../ui/KbdHint";

type Props = {
  report: Report;
  mode: "browse" | "focus";
};

export function ReaderHeader({ report, mode }: Props) {
  const { isPinned, togglePin } = usePinned();
  const pinned = isPinned(report.id);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const onCopy = async () => {
    await navigator.clipboard.writeText(report.relPath);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const onToggleFocus = () => {
    if (mode === "browse") {
      const from = encodeURIComponent(pathname + search);
      navigate(`/r/${report.id}?from=${from}`);
    } else {
      const params = new URLSearchParams(search);
      const back = params.get("from") ?? "/all";
      navigate(decodeURIComponent(back));
    }
  };

  return (
    <header className="flex items-center gap-3 border-b border-border bg-bg px-4 py-2">
      <h2 className="truncate font-serif text-lg font-semibold text-ink">{report.title}</h2>
      <span className="truncate font-mono text-xs text-muted">{report.relPath}</span>
      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          aria-label={pinned ? "Unpin" : "Pin"}
          aria-pressed={pinned}
          onClick={() => togglePin(report.id)}
          title={pinned ? "Unpin" : "Pin"}
        >
          {pinned ? "★" : "☆"}
        </Button>
        <a
          href={rawUrl(report.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:bg-panel hover:text-ink"
        >
          ↗ Open
        </a>
        <Button variant="ghost" aria-label="Copy path" onClick={onCopy}>
          {copied ? "Copied" : "⎘ Copy path"}
        </Button>
        <Button variant="ghost" aria-label="Toggle focus" onClick={onToggleFocus}>
          {mode === "focus" ? "↩ Back" : "Focus"} <KbdHint>⌘\</KbdHint>
        </Button>
      </div>
    </header>
  );
}
