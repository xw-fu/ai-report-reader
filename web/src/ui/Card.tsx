import type { ReactNode, MouseEventHandler } from "react";

type Props = {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
};

export function Card({ children, onClick, className = "" }: Props) {
  const base = "block rounded-md border border-border bg-panel p-3 text-left";
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} hover:border-accent/50 hover:bg-accent-bg/40 transition-colors ${className}`}
      >
        {children}
      </button>
    );
  }
  return <div className={`${base} ${className}`}>{children}</div>;
}
