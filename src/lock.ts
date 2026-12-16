import type { SecureStorage } from "./session";

/**
 * The app lock: when it is on, the app asks for the phone's fingerprint, face or PIN on opening and after the phone has been
 * away from the app for a while. It protects what is on screen (customers' names and numbers). It does not replace the sign-in.
 */
export const LOCK_GRACE_MS = 30_000; // coming back within this time (a quick look at another app) does not ask again

const KEY = "whatzify.lock";
const ON = "on";

/** The calls of expo-local-authentication that we use, so tests can swap in a fake. */
export type LocalAuth = {
  hasHardwareAsync: () => Promise<boolean>;
  isEnrolledAsync: () => Promise<boolean>;
  authenticateAsync: (options: { promptMessage: string; cancelLabel?: string; disableDeviceFallback?: boolean }) => Promise<{ success: boolean; error?: string }>;
};

export type UnlockResult = "ok" | "cancelled" | "failed" | "unavailable";

export function createLockSettings(storage: SecureStorage) {
  return {
    /** Off unless the owner turned it on. An unreadable setting counts as off, so the app never becomes unopenable. */
    async isEnabled(): Promise<boolean> {
      try { return (await storage.getItemAsync(KEY)) === ON; } catch { return false; }
    },
    setEnabled: (enabled: boolean) => (enabled ? storage.setItemAsync(KEY, ON) : storage.deleteItemAsync(KEY)),
  };
}

/** Ask again when the app comes back to the front? `hiddenAt` is when it went to the background (null: it has not). */
export function shouldLockOnReturn(hiddenAt: number | null, now: number, graceMs: number = LOCK_GRACE_MS): boolean {
  if (hiddenAt === null) return false;
  if (now < hiddenAt) return true; // the clock moved back: the time away cannot be trusted
  return now - hiddenAt >= graceMs;
}

const CANCELLED = new Set(["user_cancel", "system_cancel", "app_cancel"]);
const UNAVAILABLE = new Set(["not_enrolled", "not_available", "passcode_not_set"]);

/** Show the phone's own unlock prompt. The phone PIN stays allowed, so a changed fingerprint never locks the owner out. */
export async function tryUnlock(auth: LocalAuth): Promise<UnlockResult> {
  try {
    if (!(await auth.hasHardwareAsync()) || !(await auth.isEnrolledAsync())) return "unavailable";
    const result = await auth.authenticateAsync({ promptMessage: "Unlock Whatzify", cancelLabel: "Cancel" });
    if (result.success) return "ok";
    if (result.error && CANCELLED.has(result.error)) return "cancelled";
    if (result.error && UNAVAILABLE.has(result.error)) return "unavailable";
    return "failed";
  } catch {
    return "failed";
  }
}

/** The lock may only be turned on when the phone has a way to unlock it. */
export async function canTurnOn(auth: LocalAuth): Promise<boolean> {
  try { return (await auth.hasHardwareAsync()) && (await auth.isEnrolledAsync()); } catch { return false; }
}

export type TurnOnResult = "on" | "unavailable" | "cancelled" | "failed";

/** Turn the lock on, but only after one successful unlock, so the owner knows it works before relying on it. */
export async function enableLock(auth: LocalAuth, settings: { setEnabled: (enabled: boolean) => Promise<void> }): Promise<TurnOnResult> {
  if (!(await canTurnOn(auth))) return "unavailable";
  const proof = await tryUnlock(auth);
  if (proof !== "ok") return proof === "unavailable" ? "unavailable" : proof;
  try { await settings.setEnabled(true); } catch { return "failed"; }
  return "on";
}
