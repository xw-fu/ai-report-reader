import { useCallback, useEffect, useState } from "react";

// Same-tab broadcast channel. The native `storage` event only fires in OTHER
// tabs, so a custom event is needed for sibling components that mounted their
// own copy of this hook (e.g. ListPane row + ReaderHeader both consuming
// usePinned).
const SAME_TAB_EVENT = "arr:localStorageState";

type SameTabDetail = { key: string; value: string };

export function useLocalStorageState<T>(
  key: string,
  initial: T,
): [T, (next: T) => void] {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  };
  const [value, setValue] = useState<T>(read);

  const write = useCallback(
    (next: T) => {
      setValue(next);
      try {
        const serialized = JSON.stringify(next);
        localStorage.setItem(key, serialized);
        window.dispatchEvent(
          new CustomEvent<SameTabDetail>(SAME_TAB_EVENT, {
            detail: { key, value: serialized },
          }),
        );
      } catch {
        // quota exceeded etc. — keep in-memory state, drop persistence
      }
    },
    [key],
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue == null) return;
      try {
        setValue(JSON.parse(e.newValue) as T);
      } catch {
        // ignore malformed cross-tab writes
      }
    };
    const onSameTab = (e: Event) => {
      const detail = (e as CustomEvent<SameTabDetail>).detail;
      if (!detail || detail.key !== key) return;
      try {
        setValue(JSON.parse(detail.value) as T);
      } catch {
        // ignore malformed in-tab writes
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(SAME_TAB_EVENT, onSameTab);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(SAME_TAB_EVENT, onSameTab);
    };
  }, [key]);

  return [value, write];
}
