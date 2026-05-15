import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePinned } from "./usePinned";

describe("usePinned", () => {
  beforeEach(() => localStorage.clear());

  it("starts empty", () => {
    const { result } = renderHook(() => usePinned());
    expect(result.current.ids).toEqual([]);
    expect(result.current.isPinned("x")).toBe(false);
  });

  it("toggles a pin on", () => {
    const { result } = renderHook(() => usePinned());
    act(() => result.current.togglePin("a"));
    expect(result.current.isPinned("a")).toBe(true);
    expect(result.current.ids).toEqual(["a"]);
  });

  it("toggles a pin off", () => {
    const { result } = renderHook(() => usePinned());
    act(() => result.current.togglePin("a"));
    act(() => result.current.togglePin("a"));
    expect(result.current.isPinned("a")).toBe(false);
    expect(result.current.ids).toEqual([]);
  });

  it("persists across remounts", () => {
    const first = renderHook(() => usePinned());
    act(() => first.result.current.togglePin("x"));
    first.unmount();
    const second = renderHook(() => usePinned());
    expect(second.result.current.isPinned("x")).toBe(true);
  });
});
