export type Report = {
  id: string;
  relPath: string;
  title: string;
  type: "html" | "md";
  folder: string;
  mtime: number;
  sizeBytes: number;
};

export interface Source {
  id: string;
  label: string;
  path: string;
  watch: boolean;
  reportCount: number;
}

export interface SourceInput {
  label: string;
  path: string;
  watch?: boolean;
}

export async function fetchReports(): Promise<Report[]> {
  const res = await fetch("/api/reports");
  if (!res.ok) throw new Error(`GET /api/reports failed: ${res.status}`);
  return res.json();
}

export async function getSources(): Promise<Source[]> {
  const res = await fetch("/api/sources");
  if (!res.ok) throw new Error(`Failed to fetch sources: ${res.statusText}`);
  const data = await res.json();
  return data.sources;
}

export async function addSource(input: SourceInput): Promise<Source> {
  const res = await fetch("/api/sources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to add source: ${res.statusText}`);
  }
  const data = await res.json();
  return data.source;
}

export async function deleteSource(id: string): Promise<void> {
  const res = await fetch(`/api/sources/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to delete source: ${res.statusText}`);
  }
}

export async function updateSource(
  id: string,
  updates: Partial<Pick<Source, "label" | "watch">>
): Promise<Source> {
  const res = await fetch(`/api/sources/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Failed to update source: ${res.statusText}`);
  }
  const data = await res.json();
  return data.source;
}

export function rawUrl(id: string): string {
  return `/raw/${id}`;
}

export async function fetchRawText(id: string): Promise<string> {
  const res = await fetch(rawUrl(id));
  if (!res.ok) throw new Error(`GET ${rawUrl(id)} failed: ${res.status}`);
  return res.text();
}
