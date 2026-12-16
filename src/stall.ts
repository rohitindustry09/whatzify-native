/**
 * Notices a transfer that has gone quiet: if `touch()` is not called for `limitMs`, `onStall` runs once. The clock and timer are
 * passed in so this can be tested without waiting.
 */
type Deps = { now?: () => number; every?: typeof setInterval; stopEvery?: typeof clearInterval };

const CHECK_EVERY_MS = 10_000;

export function watchStall(limitMs: number, onStall: () => void, deps: Deps = {}): { touch: () => void; stop: () => void } {
  const now = deps.now ?? Date.now;
  const every = deps.every ?? setInterval;
  const stopEvery = deps.stopEvery ?? clearInterval;
  let last = now();
  const id = every(() => {
    if (now() - last < limitMs) return;
    stopEvery(id);
    onStall();
  }, Math.min(CHECK_EVERY_MS, limitMs));
  return { touch: () => { last = now(); }, stop: () => stopEvery(id) };
}
