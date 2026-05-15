import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type Props = {
  to: string;
  end?: boolean;
  icon: ReactNode;
  label: ReactNode;
  count?: number;
};

export function NavItem({ to, end, icon, label, count }: Props) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          "flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors",
          isActive
            ? "bg-accent-bg text-accent border-l-2 border-accent font-semibold"
            : "text-ink/80 hover:bg-panel hover:text-ink",
        ].join(" ")
      }
    >
      <span className="text-base leading-none">{icon}</span>
      <span className="flex-1 truncate">{label}</span>
      {count != null && (
        <span className="text-xs text-muted">{count}</span>
      )}
    </NavLink>
  );
}
