import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { fetchRawText } from "../api";

export function MarkdownViewer({ id }: { id: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(null);
    setError(null);
    fetchRawText(id).then(setText, (e) => setError(String(e)));
  }, [id]);

  if (error) return <div className="p-6 text-red-600">Failed to load: {error}</div>;
  if (text === null) return <div className="p-6 text-slate-500">Loading…</div>;

  return (
    <div className="prose prose-slate mx-auto max-w-3xl p-6 dark:prose-invert">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
