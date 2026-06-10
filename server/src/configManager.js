import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export class ConfigManager {
  constructor(configPath) {
    this.configPath = configPath;
  }

  async load() {
    try {
      const data = await readFile(this.configPath, "utf8");
      return JSON.parse(data);
    } catch (err) {
      if (err.code === "ENOENT") {
        const defaultConfig = { sources: [] };
        await mkdir(dirname(this.configPath), { recursive: true });
        await writeFile(this.configPath, JSON.stringify(defaultConfig, null, 2));
        return defaultConfig;
      }
      throw err;
    }
  }

  async save(config) {
    await writeFile(this.configPath, JSON.stringify(config, null, 2));
  }
}
