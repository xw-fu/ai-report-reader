import type { InputHTMLAttributes } from "react";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`w-full rounded-md border border-border bg-panel px-2 py-1 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none ${className}`}
    />
  );
}
