import { useState } from "react";
import { useSources } from "../hooks/useSources";
import { SourceDialog } from "../ui/SourceDialog";
import { Source } from "../api";

export function SettingsView() {
  const { sources, loading, error, add, remove, update } = useSources();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | undefined>();

  const handleAdd = () => {
    setEditingSource(undefined);
    setDialogOpen(true);
  };

  const handleEdit = (source: Source) => {
    setEditingSource(source);
    setDialogOpen(true);
  };

  const handleDelete = async (source: Source) => {
    const confirmed = window.confirm(
      `Delete "${source.label}"? This will remove ${source.reportCount} report(s) from the list.`
    );
    if (confirmed) {
      try {
        await remove(source.id);
      } catch (err) {
        alert(`Failed to delete source: ${(err as Error).message}`);
      }
    }
  };

  const handleSave = async (input: { label: string; path: string; watch?: boolean }) => {
    if (editingSource) {
      await update(editingSource.id, { label: input.label, watch: input.watch });
    } else {
      await add(input);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-gray-600 dark:text-gray-400">
        Loading sources...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-red-600 dark:text-red-400">
        Error loading sources: {error}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="text-2xl font-semibold mb-6 text-gray-900 dark:text-gray-100">
        Settings
      </h1>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
            Sources
          </h2>
          <button
            onClick={handleAdd}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Add Source
          </button>
        </div>

        {sources.length === 0 ? (
          <div className="text-gray-600 dark:text-gray-400 py-8 text-center">
            No sources configured. Click "Add Source" to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {sources.map((source) => (
              <div
                key={source.id}
                className="border border-gray-300 dark:border-gray-600 rounded p-4 bg-white dark:bg-gray-800"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900 dark:text-gray-100">
                      {source.label}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 font-mono mt-1">
                      {source.path}
                    </p>
                    <div className="flex gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                      <span>{source.reportCount} report(s)</span>
                      <span>{source.watch ? "Watching" : "Not watching"}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => handleEdit(source)}
                      className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(source)}
                      className="px-3 py-1 text-sm border border-red-300 dark:border-red-600 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SourceDialog
        open={dialogOpen}
        source={editingSource}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
