import type { ReactNode } from "react";

type Props = { title: string; hint?: ReactNode };

export function EmptyState({ title, hint }: Props) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-8 text-center">
      <p className="text-base text-muted">{title}</p>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}
