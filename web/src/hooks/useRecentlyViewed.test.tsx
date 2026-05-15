import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRecentlyViewed } from "./useRecentlyViewed";

describe("useRecentlyViewed", () => {
  beforeEach(() => localStorage.clear());

  it("starts empty", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current.entries).toEqual([]);
  });

  it("appends and orders newest first", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    act(() => result.current.markViewed("b"));
    expect(result.current.entries.map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("dedupes by moving the existing entry to the front", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    act(() => result.current.markViewed("b"));
    act(() => result.current.markViewed("a"));
    expect(result.current.entries.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("caps at 10 entries", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => {
      for (let i = 0; i < 15; i++) result.current.markViewed(`id${i}`);
    });
    expect(result.current.entries).toHaveLength(10);
    expect(result.current.entries[0].id).toBe("id14");
  });

  it("stamps openedAt with the current time", () => {
    const before = Date.now();
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.markViewed("a"));
    const after = Date.now();
    expect(result.current.entries[0].openedAt).toBeGreaterThanOrEqual(before);
    expect(result.current.entries[0].openedAt).toBeLessThanOrEqual(after);
  });
});
