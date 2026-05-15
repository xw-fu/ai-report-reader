export type Report = {
  id: string;
  relPath: string;
  title: string;
  type: "html" | "md";
  folder: string;
  mtime: number;
  sizeBytes: number;
};

export async function fetchReports(): Promise<Report[]> {
  const res = await fetch("/api/reports");
  if (!res.ok) throw new Error(`GET /api/reports failed: ${res.status}`);
  return res.json();
}

export function rawUrl(id: string): string {
  return `/raw/${id}`;
}

export async function fetchRawText(id: string): Promise<string> {
  const res = await fetch(rawUrl(id));
  if (!res.ok) throw new Error(`GET ${rawUrl(id)} failed: ${res.status}`);
  return res.text();
}
