import { describe, it, expect } from "vitest";
import { fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
  it("returns 0 when query has no characters in target", () => {
    expect(fuzzyScore("xyz", "hello")).toBe(0);
  });

  it("returns > 0 when all chars appear in order", () => {
    expect(fuzzyScore("abc", "a-b-c")).toBeGreaterThan(0);
  });

  it("ranks exact-prefix matches higher than scattered matches", () => {
    expect(fuzzyScore("rev", "revenue.html"))
      .toBeGreaterThan(fuzzyScore("rev", "user-review-summary.html"));
  });

  it("ranks consecutive matches higher than spread-out matches", () => {
    expect(fuzzyScore("rev", "revenue"))
      .toBeGreaterThan(fuzzyScore("rev", "r-e-v"));
  });

  it("is case-insensitive", () => {
    expect(fuzzyScore("REV", "revenue")).toBe(fuzzyScore("rev", "revenue"));
  });

  it("treats empty query as a match against any target", () => {
    expect(fuzzyScore("", "anything")).toBeGreaterThan(0);
  });
});
