import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { Report } from "../../api";
import { HtmlViewer } from "./HtmlViewer";
import { MarkdownViewer } from "./MarkdownViewer";
import { ReaderHeader } from "./ReaderHeader";
import { EmptyState } from "../../ui/EmptyState";
import { Button } from "../../ui/Button";
import { useRecentlyViewed } from "../../hooks/useRecentlyViewed";

type Props = {
  report: Report | null;
  loading: boolean;
  mode: "browse" | "focus";
};

export function ReaderPane({ report, loading, mode }: Props) {
  const navigate = useNavigate();
  const { markViewed } = useRecentlyViewed();

  useEffect(() => {
    if (report) markViewed(report.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.id]);

  if (loading && !report) {
    return <EmptyState title="Loading…" />;
  }
  if (!report) {
    return (
      <EmptyState
        title="This report is gone — it may have been deleted"
        hint={<Button onClick={() => navigate("/all")}>Back to all reports</Button>}
      />
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ReaderHeader report={report} mode={mode} />
      <div className="min-h-0 flex-1 overflow-auto">
        {report.type === "html" ? <HtmlViewer id={report.id} /> : <MarkdownViewer id={report.id} />}
      </div>
    </div>
  );
}
