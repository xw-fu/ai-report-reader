import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorageState } from "./useLocalStorageState";

describe("useLocalStorageState", () => {
  beforeEach(() => localStorage.clear());

  it("returns the initial value when nothing is stored", () => {
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("init");
  });

  it("returns the stored value on mount", () => {
    localStorage.setItem("k", JSON.stringify("stored"));
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("stored");
  });

  it("writes through to localStorage on update", () => {
    const { result } = renderHook(() => useLocalStorageState<number>("n", 0));
    act(() => result.current[1](42));
    expect(JSON.parse(localStorage.getItem("n")!)).toBe(42);
    expect(result.current[0]).toBe(42);
  });

  it("syncs when another tab dispatches a storage event", () => {
    const { result } = renderHook(() => useLocalStorageState<string>("k", "a"));
    act(() => {
      localStorage.setItem("k", JSON.stringify("b"));
      window.dispatchEvent(new StorageEvent("storage", {
        key: "k",
        newValue: JSON.stringify("b"),
      }));
    });
    expect(result.current[0]).toBe("b");
  });

  it("falls back to initial when stored JSON is corrupt", () => {
    localStorage.setItem("k", "{not json");
    const { result } = renderHook(() => useLocalStorageState("k", "init"));
    expect(result.current[0]).toBe("init");
  });
});
