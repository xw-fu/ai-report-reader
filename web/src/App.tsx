import { useEffect, useState } from "react";
import { useReports } from "./hooks/useReports";
import { ReportList } from "./components/ReportList";
import { DetailView } from "./components/DetailView";

export default function App() {
  const { reports, loading, error, refetch } = useReports();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = selectedId ? reports.find((r) => r.id === selectedId) : null;

  // If the selected file disappeared (e.g., deleted on disk and watcher updated
  // the list), drop the selection on the next render.
  useEffect(() => {
    if (selectedId && !loading && !reports.some((r) => r.id === selectedId)) {
      setSelectedId(null);
    }
  }, [selectedId, reports, loading]);

  if (selected) {
    return <DetailView report={selected} onBack={() => setSelectedId(null)} />;
  }

  return (
    <div className="min-h-screen">
      <ReportList
        reports={reports}
        loading={loading}
        error={error}
        onRefresh={refetch}
        onSelect={setSelectedId}
      />
    </div>
  );
}
