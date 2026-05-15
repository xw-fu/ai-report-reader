import { describe, it, expect } from "vitest";
import { parseHtmlTitle, parseMdTitle } from "../src/parseTitle.js";

describe("parseHtmlTitle", () => {
  it("returns the <title> when present", () => {
    const html = "<html><head><title>My Report</title></head><body>x</body></html>";
    expect(parseHtmlTitle(html)).toBe("My Report");
  });

  it("trims whitespace inside <title>", () => {
    const html = "<title>\n  Padded  \n</title>";
    expect(parseHtmlTitle(html)).toBe("Padded");
  });

  it("falls back to the first <h1> when <title> is missing", () => {
    const html = "<html><body><h1>Heading One</h1><p>x</p></body></html>";
    expect(parseHtmlTitle(html)).toBe("Heading One");
  });

  it("returns null when neither <title> nor <h1> is present", () => {
    expect(parseHtmlTitle("<html><body><p>nothing</p></body></html>")).toBeNull();
  });

  it("returns null on empty string", () => {
    expect(parseHtmlTitle("")).toBeNull();
  });

  it("does not throw on malformed HTML", () => {
    expect(() => parseHtmlTitle("<title>oops")).not.toThrow();
  });
});

describe("parseMdTitle", () => {
  it("returns the first level-1 heading", () => {
    expect(parseMdTitle("# Hello\n\ncontent")).toBe("Hello");
  });

  it("ignores blank lines before the heading", () => {
    expect(parseMdTitle("\n\n# Hello")).toBe("Hello");
  });

  it("ignores ## (level 2) headings", () => {
    expect(parseMdTitle("## Sub\n\n# Real")).toBe("Real");
  });

  it("strips trailing # if present", () => {
    expect(parseMdTitle("# Title #")).toBe("Title");
  });

  it("returns null when no # heading is found", () => {
    expect(parseMdTitle("just a paragraph\n\nanother")).toBeNull();
  });

  it("returns null on empty string", () => {
    expect(parseMdTitle("")).toBeNull();
  });

  it("returns null for a heading marker followed by only whitespace", () => {
    expect(parseMdTitle("#  \n\nbody")).toBeNull();
  });

  it("falls through to the next heading if the first one is empty", () => {
    expect(parseMdTitle("#  \n\n# Real")).toBe("Real");
  });
});
