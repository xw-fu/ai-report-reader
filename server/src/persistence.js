import { homedir } from "node:os";
import { join } from "node:path";
import { ConfigManager } from "./configManager.js";
import { IndexerManager } from "./indexerManager.js";

const DEFAULT_CONFIG_PATH = join(homedir(), ".ai-report-reader", "config.json");

export async function loadIndexerManager(configPath = DEFAULT_CONFIG_PATH) {
  const cm = new ConfigManager(configPath);
  const config = await cm.load();

  const im = new IndexerManager();
  await im.initialize(config.sources);

  // Wire up persistence: save config when sources change
  const originalAddSource = im.addSource.bind(im);
  const originalRemoveSource = im.removeSource.bind(im);
  const originalUpdateSource = im.updateSource.bind(im);

  im.addSource = async (source) => {
    await originalAddSource(source);
    config.sources.push(source);
    await cm.save(config);
  };

  im.removeSource = async (id) => {
    await originalRemoveSource(id);
    config.sources = config.sources.filter(s => s.id !== id);
    await cm.save(config);
  };

  im.updateSource = (id, updates) => {
    const source = originalUpdateSource(id, updates);
    const idx = config.sources.findIndex(s => s.id === id);
    if (idx >= 0) {
      config.sources[idx] = source;
      cm.save(config);
    }
    return source;
  };

  return im;
}
