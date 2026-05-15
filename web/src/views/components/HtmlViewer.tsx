import { rawUrl } from "../../api";

export function HtmlViewer({ id }: { id: string }) {
  return (
    <iframe
      src={rawUrl(id)}
      title="report"
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      className="h-full w-full border-0 bg-white"
    />
  );
}
