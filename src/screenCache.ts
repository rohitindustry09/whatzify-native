import { useCallback, useState } from "react";

/*
 * What each page last showed, kept in memory only, so coming back to a page shows it at once while it quietly refreshes.
 * It is never written to the phone's storage (a lost phone must not hold customer details) and it is emptied when the phone is unlinked.
 */
const MAX_ENTRIES = 40;
const pages = new Map<string, unknown>();
let closed = false; // true between unlinking and the next link: a request still in flight must not refill the cache

/** One key for a page and the choices that change what it shows, such as its filter. */
export const pageKey = (...parts: (string | number | null)[]): string => parts.join(":");

export function recall<T>(key: string): T | null {
  return pages.has(key) ? (pages.get(key) as T) : null;
}

export function remember<T>(key: string, value: T): void {
  if (closed) return;
  pages.delete(key); // re-inserting moves it to the newest end, so the oldest entry is the one dropped
  pages.set(key, value);
  if (pages.size > MAX_ENTRIES) {
    const oldest = pages.keys().next().value;
    if (oldest !== undefined) pages.delete(oldest);
  }
}

/** A new answer that says "could not be read" never replaces a good one: `old` tells the page to say so. */
export function keepLast<T extends { error: string | null }>(next: T, last: T | null): { value: T; old: boolean } {
  return next.error !== null && last !== null && last.error === null ? { value: last, old: true } : { value: next, old: false };
}

export const LAST_DATA = "Could not refresh. Showing the last data.";
export const SHOPIFY_SLOW = "Shopify is slow right now. This is the last list it sent.";

export function forgetAll(): void {
  pages.clear();
}

/** The phone is linked: pages may be remembered. */
export function openCache(): void {
  closed = false;
}

/** The phone is unlinked: forget everything and ignore any answer that arrives late. */
export function closeCache(): void {
  pages.clear();
  closed = true;
}

/** Like `useState(null)`, but starts from what the page last showed, and keeps every new value for next time. */
export function useRemembered<T>(key: string): [T | null, (value: T | null) => void] {
  const [value, setValue] = useState<T | null>(() => recall<T>(key));
  const set = useCallback((next: T | null) => {
    if (next !== null) remember(key, next);
    setValue(next);
  }, [key]);
  return [value, set];
}
