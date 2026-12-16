/** How far a view's bottom edge must move up so the on-screen keyboard does not cover it. Both numbers are measured from the top of the window. */
export function liftFor(viewBottom: number, keyboardTop: number): number {
  if (!Number.isFinite(viewBottom) || !Number.isFinite(keyboardTop)) return 0;
  return Math.max(0, Math.round(viewBottom - keyboardTop));
}
