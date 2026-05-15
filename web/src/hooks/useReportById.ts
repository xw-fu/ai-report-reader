import { useReports } from "./useReports";

export function useReportById(id: string | undefined) {
  const { reports, loading } = useReports();
  if (!id) return { report: null, loading };
  const report = reports.find((r) => r.id === id) ?? null;
  return { report, loading };
}
