import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanRoot, buildReport, createIndex } from "../src/indexer.js";

let root;

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "rr-")));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("scanRoot", () => {
  it("returns empty array for empty dir", async () => {
    expect(await scanRoot(root)).toEqual([]);
  });

  it("finds .html, .htm, .md, .markdown; ignores others", async () => {
    await writeFile(join(root, "a.html"), "<title>A</title>");
    await writeFile(join(root, "b.htm"), "<title>B</title>");
    await writeFile(join(root, "c.md"), "# C");
    await writeFile(join(root, "d.markdown"), "# D");
    await writeFile(join(root, "e.txt"), "ignored");
    await writeFile(join(root, "f.png"), "ignored");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath).sort()).toEqual([
      "a.html",
      "b.htm",
      "c.md",
      "d.markdown",
    ]);
  });

  it("recurses into subdirectories", async () => {
    await mkdir(join(root, "sub", "deep"), { recursive: true });
    await writeFile(join(root, "top.html"), "<title>Top</title>");
    await writeFile(join(root, "sub", "mid.md"), "# Mid");
    await writeFile(join(root, "sub", "deep", "low.html"), "<title>Low</title>");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath).sort()).toEqual([
      "sub/deep/low.html",
      "sub/mid.md",
      "top.html",
    ]);
  });

  it("ignores dotfiles and dotdirs", async () => {
    await mkdir(join(root, ".hidden"));
    await writeFile(join(root, ".hidden", "x.html"), "<title>X</title>");
    await writeFile(join(root, ".secret.md"), "# Secret");
    await writeFile(join(root, "visible.html"), "<title>V</title>");
    const reports = await scanRoot(root);
    expect(reports.map((r) => r.relPath)).toEqual(["visible.html"]);
  });
});

describe("buildReport", () => {
  it("populates all fields", async () => {
    const abs = join(root, "research", "x.html");
    await mkdir(join(root, "research"));
    await writeFile(abs, "<title>Eval</title>");
    const r = await buildReport(abs, root);
    expect(r.relPath).toBe("research/x.html");
    expect(r.absPath).toBe(abs);
    expect(r.title).toBe("Eval");
    expect(r.type).toBe("html");
    expect(r.folder).toBe("research");
    expect(typeof r.mtime).toBe("number");
    expect(r.sizeBytes).toBeGreaterThan(0);
    expect(r.id).toMatch(/^[0-9a-f]{12}$/);
  });

  it("falls back to filename when title cannot be parsed", async () => {
    const abs = join(root, "no-title.html");
    await writeFile(abs, "<p>no headings</p>");
    const r = await buildReport(abs, root);
    expect(r.title).toBe("no-title.html");
  });

  it("uses md type for .md and .markdown", async () => {
    const a = join(root, "a.md");
    const b = join(root, "b.markdown");
    await writeFile(a, "# A");
    await writeFile(b, "# B");
    expect((await buildReport(a, root)).type).toBe("md");
    expect((await buildReport(b, root)).type).toBe("md");
  });

  it("derives folder = '' for files at root", async () => {
    const abs = join(root, "x.md");
    await writeFile(abs, "# X");
    expect((await buildReport(abs, root)).folder).toBe("");
  });

  it("produces stable ids for the same relPath", async () => {
    const abs = join(root, "stable.html");
    await writeFile(abs, "<title>S</title>");
    const r1 = await buildReport(abs, root);
    const r2 = await buildReport(abs, root);
    expect(r1.id).toBe(r2.id);
  });
});

describe("createIndex", () => {
  it("loads initial reports and exposes list()/get()", async () => {
    await writeFile(join(root, "a.html"), "<title>A</title>");
    await writeFile(join(root, "b.md"), "# B");
    const idx = await createIndex(root, { watch: false });
    const list = idx.list();
    expect(list.map((r) => r.title).sort()).toEqual(["A", "B"]);
    expect(idx.get(list[0].id)).toBeDefined();
    await idx.close();
  });

  it("watcher picks up add/change/unlink within 1s", async () => {
    const idx = await createIndex(root, { watch: true });
    expect(idx.list()).toHaveLength(0);

    await writeFile(join(root, "added.html"), "<title>Added</title>");
    await waitUntil(() => idx.list().some((r) => r.relPath === "added.html"), 1500);
    expect(idx.list().find((r) => r.relPath === "added.html").title).toBe("Added");

    await writeFile(join(root, "added.html"), "<title>Edited</title>");
    await waitUntil(
      () => idx.list().find((r) => r.relPath === "added.html")?.title === "Edited",
      1500,
    );

    await rm(join(root, "added.html"));
    await waitUntil(() => idx.list().every((r) => r.relPath !== "added.html"), 1500);

    await idx.close();
  }, 10000);

  it("watcher ignores files written into a hidden subdirectory", async () => {
    const idx = await createIndex(root, { watch: true });
    await mkdir(join(root, ".hidden"), { recursive: true });
    await writeFile(join(root, ".hidden", "secret.html"), "<title>Secret</title>");
    await writeFile(join(root, "visible.html"), "<title>Visible</title>");
    await waitUntil(
      () => idx.list().some((r) => r.relPath === "visible.html"),
      1500,
    );
    // Give the watcher an extra moment to (incorrectly) pick up the hidden file
    await new Promise((r) => setTimeout(r, 200));
    expect(idx.list().every((r) => !r.relPath.startsWith(".hidden"))).toBe(true);
    await idx.close();
  }, 10000);
});

async function waitUntil(predicate, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("waitUntil timed out");
}
