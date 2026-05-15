import { readdir, stat, readFile } from "node:fs/promises";
import { join, relative, dirname, basename, sep, posix } from "node:path";
import { createHash } from "node:crypto";
import { parseHtmlTitle, parseMdTitle } from "./parseTitle.js";

const EXTS = new Set([".html", ".htm", ".md", ".markdown"]);
const TITLE_PARSE_LIMIT_BYTES = 16 * 1024;

function toPosix(p) {
  return p.split(sep).join(posix.sep);
}

function isReportFile(name) {
  if (name.startsWith(".")) return false;
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  return EXTS.has(name.slice(dot).toLowerCase());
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
  } catch {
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
      } catch {
        // skip unreadable files
      }
    }
  }
}

export async function buildReport(absPath, rootPath) {
  const st = await stat(absPath);
  const relPosix = toPosix(relative(rootPath, absPath));
  const ext = absPath.slice(absPath.lastIndexOf(".")).toLowerCase();
  const type = ext === ".md" || ext === ".markdown" ? "md" : "html";
  const folderRaw = dirname(relPosix);
  const folder = folderRaw === "." ? "" : folderRaw;

  const head = await readHead(absPath, TITLE_PARSE_LIMIT_BYTES);
  const parsed =
    type === "html" ? parseHtmlTitle(head) : parseMdTitle(head);
  const title = parsed ?? basename(absPath);

  const id = createHash("sha1").update(relPosix).digest("hex").slice(0, 12);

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
