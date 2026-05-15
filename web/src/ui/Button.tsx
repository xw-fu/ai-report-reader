import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "default" | "ghost" | "icon";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
};

export function Button({ variant = "default", className = "", children, ...rest }: Props) {
  const base = "inline-flex items-center gap-1.5 rounded-md text-sm transition-colors disabled:opacity-50";
  const variants: Record<Variant, string> = {
    default: "border border-border bg-panel px-2.5 py-1 text-ink hover:bg-accent-bg/50",
    ghost:   "px-2 py-1 text-muted hover:text-ink hover:bg-panel",
    icon:    "h-7 w-7 justify-center text-muted hover:text-ink hover:bg-panel rounded-md",
  };
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
