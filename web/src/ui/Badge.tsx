type Props = { type: "html" | "md" };

export function Badge({ type }: Props) {
  const base = "inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide";
  const variant =
    type === "html" ? "bg-html-bg text-html-fg" : "bg-md-bg text-md-fg";
  return <span className={`${base} ${variant}`}>{type.toUpperCase()}</span>;
}
