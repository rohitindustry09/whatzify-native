/*
 * Where a list was scrolled to, so opening a chat and coming back lands on the same spot instead of the top.
 * These two functions are the decisions; useScrollMemory.ts does the scrolling.
 */

/**
 * The offset to scroll to now, or null when it is not time yet: nothing saved, the list or screen not measured, or nothing to scroll.
 * A list that is still filling in goes as far as it can for now (the caller asks again as it grows), and one that got shorter ends at its bottom.
 */
export function restoreTarget(saved: number | null, content: number, viewport: number): number | null {
  if (saved === null || !Number.isFinite(saved) || saved <= 1) return null;
  if (!Number.isFinite(content) || !Number.isFinite(viewport) || content <= 0 || viewport <= 0) return null;
  const farthest = content - viewport;
  return farthest <= 0 ? null : Math.min(saved, farthest);
}

/** The list is back where it was (within a couple of points, because the scroll position is rounded). */
export const reachedOffset = (current: number, saved: number): boolean => Math.abs(current - saved) <= 2;
