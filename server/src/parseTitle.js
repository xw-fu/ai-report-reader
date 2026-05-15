import { parse } from "node-html-parser";

export function parseHtmlTitle(html) {
  if (!html) return null;
  try {
    const root = parse(html);
    const titleEl = root.querySelector("title");
    if (titleEl) {
      const text = titleEl.text.trim();
      if (text) return text;
    }
    const h1 = root.querySelector("h1");
    if (h1) {
      const text = h1.text.trim();
      if (text) return text;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseMdTitle(md) {
  if (!md) return null;
  const lines = md.split(/\r?\n/);
  for (const line of lines) {
    const m = /^# +(.+?)(?: +#+)?\s*$/.exec(line);
    if (m) {
      const title = m[1].trim();
      if (title) return title;
    }
  }
  return null;
}
