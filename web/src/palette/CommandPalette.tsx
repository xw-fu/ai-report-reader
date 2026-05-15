import { useEffect, useMemo, useRef, useState } from "react";
import type { Report } from "../api";
import { fuzzyScore } from "../util/fuzzy";
import { Badge } from "../ui/Badge";

type Props = {
  open: boolean;
  reports: Report[];
  onSelect: (report: Report) => void;
  onClose: () => void;
};

export function CommandPalette({ open, reports, onSelect, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const matches = useMemo(() => {
    return reports
      .map((r) => ({ r, score: fuzzyScore(query, `${r.title} ${r.relPath}`) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map(({ r }) => r);
  }, [reports, query]);

  useEffect(() => {
    if (active >= matches.length) setActive(0);
  }, [matches.length, active]);

  // Capture Escape at the window level (capture phase) so global hotkey
  // handlers above us never see it. React 18 eagerly flushes setState during
  // discrete events, which would otherwise let any window keydown listener
  // observe the post-close state and fire its own action.
  useEffect(() => {
    if (!open) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onWindowKey, { capture: true });
    return () => window.removeEventListener("keydown", onWindowKey, { capture: true });
  }, [open, onClose]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, matches.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const pick = matches[active];
      if (pick) onSelect(pick);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[15vh]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-md border border-border bg-panel shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          role="textbox"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search reports…"
          className="w-full border-b border-border bg-bg px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none"
        />
        <ul className="max-h-[50vh] overflow-auto">
          {matches.length === 0 ? (
            <li className="p-4 text-center text-sm text-muted">No matches.</li>
          ) : (
            matches.map((r, i) => (
              <li
                key={r.id}
                onMouseEnter={() => setActive(i)}
                onClick={() => onSelect(r)}
                className={[
                  "flex cursor-pointer items-center gap-2 px-3 py-2 text-sm",
                  i === active ? "bg-accent-bg text-ink" : "text-ink/90",
                ].join(" ")}
              >
                <Badge type={r.type} />
                <span className="truncate font-medium">{r.title}</span>
                <span className="ml-auto truncate font-mono text-xs text-muted">{r.relPath}</span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
