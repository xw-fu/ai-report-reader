import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ConfigManager } from "../src/configManager.js";

describe("ConfigManager", () => {
  let tmpDir;
  let configPath;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "config-test-"));
    configPath = join(tmpDir, "config.json");
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it("creates config file with empty sources if not exists", async () => {
    const cm = new ConfigManager(configPath);
    const config = await cm.load();
    expect(config).toEqual({ sources: [] });
  });

  it("saves config to file", async () => {
    const cm = new ConfigManager(configPath);
    await cm.load();
    const config = {
      sources: [
        { id: "abc123", label: "Test", path: "/tmp/test", watch: true }
      ]
    };
    await cm.save(config);
    const loaded = await cm.load();
    expect(loaded).toEqual(config);
  });
});
