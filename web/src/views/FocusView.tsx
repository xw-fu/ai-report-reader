import { useParams } from "react-router-dom";
import { useReportById } from "../hooks/useReportById";
import { ReaderPane } from "./components/ReaderPane";

export function FocusView() {
  const { id } = useParams<{ id: string }>();
  const { report, loading } = useReportById(id);
  return (
    <div className="h-full min-h-0">
      <ReaderPane report={report} loading={loading} mode="focus" />
    </div>
  );
}
