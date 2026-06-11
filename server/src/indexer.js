import { readdir, stat, readFile } from "node:fs/promises";
import { join, relative, dirname, basename, sep, posix } from "node:path";
import { createHash } from "node:crypto";
import chokidar from "chokidar";
import { parseHtmlTitle, parseMdTitle } from "./parseTitle.js";

const EXTS = new Set([".html", ".htm", ".md", ".markdown"]);
const TITLE_PARSE_LIMIT_BYTES = 16 * 1024;

function toPosix(p) {
  return p.split(sep).join(posix.sep);
}

function extOf(name) {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

function isReportFile(name) {
  if (name.startsWith(".")) return false;
  return EXTS.has(extOf(name));
}

function idFor(relPosix) {
  return createHash("sha1").update(relPosix).digest("hex").slice(0, 12);
}

export async function scanRoot(rootPath) {
  const out = [];
  await walk(rootPath, rootPath, out);
  return out;
}

async function walk(dir, rootPath, out) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    console.warn(`[indexer] failed to read dir ${dir}:`, err.message);
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(abs, rootPath, out);
    } else if (entry.isFile() && isReportFile(entry.name)) {
      try {
        out.push(await buildReport(abs, rootPath));
      } catch (err) {
        console.warn(`[indexer] failed to build report for ${abs}:`, err.message);
      }
    }
  }
}

export async function buildReport(absPath, rootPath) {
  const st = await stat(absPath);
  const relPosix = toPosix(relative(rootPath, absPath));
  const ext = extOf(basename(absPath));
  const type = ext === ".md" || ext === ".markdown" ? "md" : "html";
  const folderRaw = dirname(relPosix);
  const folder = folderRaw === "." ? "" : folderRaw;

  const head = await readHead(absPath, TITLE_PARSE_LIMIT_BYTES);
  const parsed =
    type === "html" ? parseHtmlTitle(head) : parseMdTitle(head);
  const title = parsed ?? basename(absPath);

  const id = idFor(relPosix);

  return {
    id,
    relPath: relPosix,
    absPath,
    title,
    type,
    folder,
    mtime: st.mtimeMs,
    sizeBytes: st.size,
  };
}

async function readHead(absPath, limit) {
  const buf = await readFile(absPath);
  return buf.slice(0, limit).toString("utf8");
}

export async function createIndex(rootPath, { watch = true, configPath } = {}) {
  const map = new Map();

  // Store configPath for potential future use (e.g., loading source configuration)
  if (configPath) {
    // Config path is available but not currently used
    // Future: load config from configPath if needed
  }

  const initial = await scanRoot(rootPath);
  for (const r of initial) map.set(r.id, r);

  let watcher = null;
  if (watch) {
    watcher = chokidar.watch(rootPath, {
      ignoreInitial: true,
      followSymlinks: false,
      ignored: (p) => p.split(sep).some((seg) => seg.startsWith(".")),
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 30 },
    });

    const onUpsert = async (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      try {
        const r = await buildReport(absPath, rootPath);
        map.set(r.id, r);
      } catch (err) {
        console.warn(`[indexer] watcher failed to upsert ${absPath}:`, err.message);
      }
    };

    const onUnlink = (absPath) => {
      const name = basename(absPath);
      if (!isReportFile(name)) return;
      const relPosix = toPosix(relative(rootPath, absPath));
      const id = idFor(relPosix);
      map.delete(id);
    };

    watcher.on("add", onUpsert);
    watcher.on("change", onUpsert);
    watcher.on("unlink", onUnlink);

    await new Promise((resolve, reject) => {
      watcher.once("ready", resolve);
      watcher.once("error", reject);
    });
  }

  return {
    rootPath,
    list() {
      return [...map.values()].sort((a, b) => b.mtime - a.mtime);
    },
    get(id) {
      return map.get(id);
    },
    count() {
      return map.size;
    },
    async close() {
      if (watcher) await watcher.close();
    },
  };
}
