const UNITS: [number, string][] = [
  [60_000, "m"],
  [3_600_000, "h"],
  [86_400_000, "d"],
  [2_592_000_000, "mo"],
  [31_536_000_000, "y"],
];

export function relativeTime(mtime: number, now = Date.now()): string {
  const diff = now - mtime;
  if (diff < 60_000) return "just now";
  for (let i = 0; i < UNITS.length - 1; i++) {
    const [thisUnit, label] = UNITS[i];
    const [nextUnit] = UNITS[i + 1];
    if (diff < nextUnit) {
      return `${Math.floor(diff / thisUnit)}${label} ago`;
    }
  }
  const [lastUnit, lastLabel] = UNITS[UNITS.length - 1];
  return `${Math.floor(diff / lastUnit)}${lastLabel} ago`;
}
