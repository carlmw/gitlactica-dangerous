export type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

/** Even reading `localStorage` throws when a browser is set to block it. */
export function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
