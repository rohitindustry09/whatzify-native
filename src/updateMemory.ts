import type { ReleaseInfo, UpdateStep } from "./appVersion";

/**
 * What the app has already learned about updates, kept outside any screen. Home is rebuilt every time you come back to it,
 * so without this a "Later" would be forgotten, the server asked again on every visit, and a download under way would lose its progress.
 * Memory only: it is gone when the app closes, and it starts over when the phone is linked again.
 */
export type UpdateMemory = { token: string; release: ReleaseInfo | null; dismissed: string[]; lastCheck: number; step: UpdateStep; recheck: boolean };

export const updateMemory: UpdateMemory = { token: "", release: null, dismissed: [], lastCheck: 0, step: { phase: "idle" }, recheck: false };

/** The memory for this phone link. A different link (after unlinking) gets a clean slate. */
export function memoryFor(token: string, memory: UpdateMemory = updateMemory): UpdateMemory {
  if (memory.token !== token) {
    memory.token = token;
    memory.release = null;
    memory.dismissed = [];
    memory.lastCheck = 0;
    memory.step = { phase: "idle" };
    memory.recheck = false;
  }
  return memory;
}

/** The memory only if it still belongs to this link. A late answer from an old link (unlinked, then linked again) gets null, and never resets the new link's memory. */
export const liveMemory = (token: string, memory: UpdateMemory = updateMemory): UpdateMemory | null => (memory.token === token ? memory : null);

const listeners = new Set<() => void>();

/** Hear about every change to the memory (a new step, or a request to look again). Returns the way to stop listening. */
export function subscribeUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const announceChange = (): void => { for (const listener of [...listeners]) listener(); };

/** Ask the server about a new version right now (a notification just said there is one), whatever was checked a moment ago. */
export function requestUpdateCheck(memory: UpdateMemory = updateMemory): void {
  memory.lastCheck = 0;
  memory.recheck = true;
  announceChange();
}
