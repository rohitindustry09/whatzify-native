import type { ReleaseInfo } from "./appVersion";

/**
 * What the app has already learned about updates, kept outside any screen. Home is rebuilt every time you come back to it,
 * so without this a "Later" would be forgotten and the server asked again on every visit.
 * Memory only: it is gone when the app closes, and it starts over when the phone is linked again.
 */
export type UpdateMemory = { token: string; release: ReleaseInfo | null; dismissed: string[]; lastCheck: number };

export const updateMemory: UpdateMemory = { token: "", release: null, dismissed: [], lastCheck: 0 };

/** The memory for this phone link. A different link (after unlinking) gets a clean slate. */
export function memoryFor(token: string, memory: UpdateMemory = updateMemory): UpdateMemory {
  if (memory.token !== token) {
    memory.token = token;
    memory.release = null;
    memory.dismissed = [];
    memory.lastCheck = 0;
  }
  return memory;
}
