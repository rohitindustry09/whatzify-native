/**
 * The bottom bar floats over the pages with nothing behind it, so a page scrolls underneath it. A page that scrolls adds this much
 * room at its end, so its last card or button can always be scrolled up above the bar.
 */
export const DOCK_CLEARANCE = 104;
export const dockPad = { paddingBottom: DOCK_CLEARANCE } as const;
