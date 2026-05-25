import { useRef, useState, useCallback } from "react";
import { rawUrl } from "../../api";

export function HtmlViewer({ id }: { id: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  const handleLoad = useCallback(() => {
    const iframe = iframeRef.current;
    const container = containerRef.current;
    if (!iframe || !container) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const h = doc.documentElement.scrollHeight;
      if (h) setContentHeight(h);
      // Forward wheel events from inside the iframe to the outer scroll container,
      // since scroll chaining across iframe boundaries is unreliable.
      doc.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          container.scrollBy({ top: e.deltaY });
        },
        { passive: false },
      );
    } catch {}
  }, []);

  return (
    <div ref={containerRef} className="h-full overflow-y-auto">
      <iframe
        key={id}
        ref={iframeRef}
        src={rawUrl(id)}
        title="report"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        onLoad={handleLoad}
        className="w-full border-0 bg-white"
        style={{ height: contentHeight != null ? `${contentHeight}px` : "100%" }}
      />
    </div>
  );
}
