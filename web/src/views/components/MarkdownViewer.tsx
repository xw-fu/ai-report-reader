import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { fetchRawText } from "../../api";
import { Skeleton } from "../../ui/Skeleton";

export function MarkdownViewer({ id }: { id: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(null);
    setError(null);
    fetchRawText(id).then(setText, (e) => setError(String(e)));
  }, [id]);

  if (error) {
    return <div className="p-6 text-accent">Failed to load: {error}</div>;
  }
  if (text === null) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
    );
  }

  return (
    <article
      className="prose prose-sm dark:prose-invert mx-auto max-w-3xl px-6 py-8
                 prose-headings:font-serif prose-headings:text-ink
                 prose-p:text-ink prose-li:text-ink
                 prose-a:text-accent prose-a:no-underline hover:prose-a:underline
                 prose-code:before:content-none prose-code:after:content-none
                 prose-code:rounded prose-code:bg-panel prose-code:px-1 prose-code:py-0.5
                 prose-pre:bg-panel prose-pre:border prose-pre:border-border
                 prose-blockquote:border-accent prose-blockquote:text-ink/80"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {text}
      </ReactMarkdown>
    </article>
  );
}
