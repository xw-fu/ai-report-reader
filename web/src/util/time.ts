const UNITS: [number, string][] = [
  [60_000, "s"],
  [3_600_000, "m"],
  [86_400_000, "h"],
  [2_592_000_000, "d"],
  [31_536_000_000, "mo"],
];

export function relativeTime(mtime: number, now = Date.now()): string {
  const diff = now - mtime;
  if (diff < 60_000) return "just now";
  for (let i = 0; i < UNITS.length - 1; i++) {
    const [thisUnit, label] = UNITS[i];
    const [nextUnit] = UNITS[i + 1];
    if (diff < nextUnit) {
      const value = Math.floor(diff / thisUnit);
      return `${value}${label} ago`;
    }
  }
  const [yearUnit] = UNITS[UNITS.length - 1];
  return `${Math.floor(diff / yearUnit)}y ago`;
}
