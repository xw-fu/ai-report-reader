import "@testing-library/jest-dom/vitest";

// Node 25+ ships an experimental built-in localStorage that requires the
// --localstorage-file CLI flag to be usable; without it, `clear()` and other
// methods throw. That native binding shadows jsdom's localStorage in the test
// environment. Replace it with a simple in-memory shim so tests have a stable
// Storage implementation regardless of Node version.
class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  key(i: number): string | null {
    return [...this.store.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.store.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.store.set(k, String(v));
  }
  removeItem(k: string): void {
    this.store.delete(k);
  }
  clear(): void {
    this.store.clear();
  }
}

Object.defineProperty(globalThis, "localStorage", {
  value: new MemoryStorage(),
  writable: true,
});
Object.defineProperty(globalThis, "sessionStorage", {
  value: new MemoryStorage(),
  writable: true,
});
