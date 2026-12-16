import type { FailureReason, PulseResult } from "./api";

/**
 * Keeps a screen in step with the store. Every few seconds it asks the server for one short marker that changes whenever a
 * message arrives or a chat is read, and tells the screen to reload only when the marker is different from last time.
 * The first answer is just the starting point, so opening a screen never causes a second, pointless load.
 */
export type Pulse = { tick: () => Promise<void>; start: () => void; stop: () => void };

type Options = {
  poll: () => Promise<PulseResult>;
  onChange: () => void;
  /** Called when the check itself failed (for example the phone was signed out), so the app can react. */
  onFailure?: (reason: FailureReason) => void;
  intervalMs: number;
  /**
   * Also reload on the very first answer. A screen loads its data and starts the pulse at the same moment, so a change that
   * lands in between would otherwise be taken as the starting point and never shown.
   */
  syncOnFirst?: boolean;
};

export function createPulse({ poll, onChange, onFailure, intervalMs, syncOnFirst = false }: Options): Pulse {
  let last: string | null = null;
  let inFlight: Promise<void> | null = null;
  let generation = 0; // bumped by stop(), so an answer that arrives after stopping is ignored
  let timer: ReturnType<typeof setInterval> | null = null;

  const run = async (mine: number) => {
    const result = await poll();
    if (mine !== generation) return;
    if (!result.ok) {
      onFailure?.(result.reason);
      return; // a failed check says nothing about the data: keep the last marker
    }
    const changed = last === null ? syncOnFirst : result.marker !== last;
    last = result.marker;
    if (changed) onChange();
  };

  const tick = () => {
    if (inFlight) return inFlight; // a slow check is never started a second time
    const done: Promise<void> = run(generation).finally(() => { if (inFlight === done) inFlight = null; });
    inFlight = done;
    return done;
  };

  return {
    tick,
    start() {
      if (timer) return;
      generation++;
      void tick();
      timer = setInterval(() => void tick(), intervalMs);
    },
    stop() {
      generation++;
      inFlight = null; // its answer will be ignored, so a later start must not wait for it
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
