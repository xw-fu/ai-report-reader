import { useCallback } from "react";
import { useLocalStorageState } from "./useLocalStorageState";

const KEY = "arr.pinned";

export function usePinned() {
  const [ids, setIds] = useLocalStorageState<string[]>(KEY, []);
  const isPinned = useCallback((id: string) => ids.includes(id), [ids]);
  const togglePin = useCallback(
    (id: string) => {
      setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    },
    [ids, setIds],
  );
  return { ids, isPinned, togglePin };
}
