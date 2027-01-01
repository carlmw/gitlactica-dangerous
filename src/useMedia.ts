import { useCallback, useSyncExternalStore } from "react";

/** For people who get ill from motion, or are sensitive to flashes. */
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** Phones, either way up. Change it in index.css and reading.css too. */
export const SMALL_SCREEN = "(max-width: 40rem), (max-height: 30rem)";

/** Whether a media query matches, kept up to date. False outside a browser. */
export function useMedia(query: string) {
  const subscribe = useCallback((listener: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", listener);
    return () => list.removeEventListener("change", listener);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
