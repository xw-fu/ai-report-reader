export function KbdHint({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-sm border border-border bg-panel px-1 py-px font-mono text-xs text-muted">
      {children}
    </kbd>
  );
}
