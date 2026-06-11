import { Source } from "../api";

interface SourceSelectorProps {
  sources: Source[];
  selectedId: string | null;
  onChange: (id: string | null) => void;
}

export function SourceSelector({ sources, selectedId, onChange }: SourceSelectorProps) {
  return (
    <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700">
      <select
        value={selectedId || ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
      >
        <option value="">All Sources</option>
        {sources.map((source) => (
          <option key={source.id} value={source.id}>
            {source.label} ({source.reportCount})
          </option>
        ))}
      </select>
    </div>
  );
}
