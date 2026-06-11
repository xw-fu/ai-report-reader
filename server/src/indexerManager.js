import { createIndex } from "./indexer.js";

export class IndexerManager {
  constructor() {
    this.indexers = new Map();
  }

  async initialize(sources) {
    for (const source of sources) {
      try {
        const indexer = await createIndex(source.path, { watch: source.watch, sourceId: source.id });
        this.indexers.set(source.id, { source, indexer });
      } catch (err) {
        console.warn(`[IndexerManager] Failed to initialize source ${source.id}:`, err.message);
      }
    }
  }

  listSources() {
    return Array.from(this.indexers.values()).map(({ source, indexer }) => ({
      id: source.id,
      label: source.label,
      path: source.path,
      watch: source.watch,
      reportCount: indexer.count()
    }));
  }

  async addSource(source) {
    if (this.indexers.has(source.id)) {
      throw new Error(`Source ${source.id} already exists`);
    }
    const indexer = await createIndex(source.path, { watch: source.watch, sourceId: source.id });
    this.indexers.set(source.id, { source, indexer });
  }

  async removeSource(id) {
    const entry = this.indexers.get(id);
    if (!entry) {
      throw new Error(`Source ${id} not found`);
    }
    await entry.indexer.close();
    this.indexers.delete(id);
  }

  getReports(sourceId = null) {
    if (sourceId) {
      const entry = this.indexers.get(sourceId);
      if (!entry) return [];
      return entry.indexer.list();
    }
    const allReports = [];
    for (const { indexer } of this.indexers.values()) {
      allReports.push(...indexer.list());
    }
    return allReports.sort((a, b) => b.mtime - a.mtime);
  }

  getReport(id) {
    for (const { indexer } of this.indexers.values()) {
      const report = indexer.get(id);
      if (report) return report;
    }
    return null;
  }

  updateSource(id, updates) {
    const entry = this.indexers.get(id);
    if (!entry) {
      throw new Error(`Source ${id} not found`);
    }
    if (updates.label !== undefined) {
      entry.source.label = updates.label;
    }
    if (updates.watch !== undefined) {
      entry.source.watch = updates.watch;
    }
    return entry.source;
  }

  async close() {
    const promises = [];
    for (const { indexer } of this.indexers.values()) {
      promises.push(indexer.close());
    }
    await Promise.all(promises);
    this.indexers.clear();
  }
}
