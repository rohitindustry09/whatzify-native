/** Where a screen sits: its key, the family it belongs to, how deep it is inside that family, and its place along the tab bar. */
export type Route = { key: string; group: string; depth: number; order: number };

/** How two screens move, in widths of the screen: where the new one starts, where the old one ends, and which is drawn on top. */
export type Slide = { enterFrom: number; leaveTo: number; enterOnTop: boolean };

const DRIFT = 0.3; // the page underneath moves a little less than the one on top, which is what makes a push feel like depth

/**
 * Going deeper inside one family (opening a page) slides the new page over the old from the right; going back slides it away to the right.
 * Otherwise screens slide along the tab bar: a tab further along comes in from the right, an earlier one from the left.
 */
export function slideBetween(from: Route, to: Route): Slide | null {
  if (from.key === to.key) return null;
  if (from.group === to.group && from.depth !== to.depth) {
    return to.depth > from.depth
      ? { enterFrom: 1, leaveTo: -DRIFT, enterOnTop: true }
      : { enterFrom: -DRIFT, leaveTo: 1, enterOnTop: false };
  }
  return to.order >= from.order ? { enterFrom: 1, leaveTo: -1, enterOnTop: true } : { enterFrom: -1, leaveTo: 1, enterOnTop: true };
}
