type Props = {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
};

export function Pill({ children, active, onClick }: Props) {
  const base = "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors";
  const state = active
    ? "bg-accent-bg border-accent text-accent"
    : "bg-panel border-border text-muted hover:text-ink";
  return (
    <button type="button" onClick={onClick} className={`${base} ${state}`}>
      {children}
    </button>
  );
}
