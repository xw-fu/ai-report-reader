import { useState, useEffect } from "react";
import { Source, SourceInput } from "../api";

interface SourceDialogProps {
  open: boolean;
  source?: Source;
  onClose: () => void;
  onSave: (input: SourceInput) => Promise<void>;
}

export function SourceDialog({ open, source, onClose, onSave }: SourceDialogProps) {
  const [label, setLabel] = useState("");
  const [path, setPath] = useState("");
  const [watch, setWatch] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (source) {
        setLabel(source.label);
        setPath(source.path);
        setWatch(source.watch);
      } else {
        setLabel("");
        setPath("");
        setWatch(true);
      }
      setError("");
    }
  }, [open, source]);

  const handleSave = async () => {
    if (!label.trim()) {
      setError("Label is required");
      return;
    }
    if (!path.trim()) {
      setError("Path is required");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({ label: label.trim(), path: path.trim(), watch });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-full max-w-md">
        <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">
          {source ? "Edit Source" : "Add Source"}
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Label
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              placeholder="e.g., Work Reports"
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Path
            </label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
              placeholder="/absolute/path/to/reports"
              disabled={saving || !!source}
            />
            {source && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Path cannot be changed after creation
              </p>
            )}
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="watch"
              checked={watch}
              onChange={(e) => setWatch(e.target.checked)}
              className="mr-2"
              disabled={saving}
            />
            <label htmlFor="watch" className="text-sm text-gray-700 dark:text-gray-300">
              Watch for file changes
            </label>
          </div>

          {error && (
            <div className="text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
            disabled={saving}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
