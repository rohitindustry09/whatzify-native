import assert from "node:assert/strict";
import { test } from "node:test";
import { LOCK_GRACE_MS, createLockSettings, shouldLockOnReturn, tryUnlock, canTurnOn, enableLock, type LocalAuth } from "./lock";
import type { SecureStorage } from "./session";

const memory = (): SecureStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (key) => data.get(key) ?? null,
    setItemAsync: async (key, value) => { data.set(key, value); },
    deleteItemAsync: async (key) => { data.delete(key); },
  };
};

const auth = (over: Partial<LocalAuth> = {}): LocalAuth => ({
  hasHardwareAsync: async () => true,
  isEnrolledAsync: async () => true,
  authenticateAsync: async () => ({ success: true }),
  ...over,
});

test("the lock is off until the owner turns it on, and the choice survives a restart", async () => {
  const storage = memory();
  assert.equal(await createLockSettings(storage).isEnabled(), false);
  await createLockSettings(storage).setEnabled(true);
  assert.equal(await createLockSettings(storage).isEnabled(), true);
  await createLockSettings(storage).setEnabled(false);
  assert.equal(await createLockSettings(storage).isEnabled(), false);
});

test("a broken or unreadable setting never locks the owner out of reading it", async () => {
  const storage = memory();
  storage.data.set("whatzify.lock", "banana");
  assert.equal(await createLockSettings(storage).isEnabled(), false);
  const throwing: SecureStorage = { ...storage, getItemAsync: async () => { throw new Error("keystore"); } };
  assert.equal(await createLockSettings(throwing).isEnabled(), false);
});

test("coming back quickly does not lock again, coming back after the grace time does", () => {
  const t0 = 1_000_000;
  assert.equal(shouldLockOnReturn(null, t0), false); // never went to the background
  assert.equal(shouldLockOnReturn(t0, t0 + LOCK_GRACE_MS - 1), false);
  assert.equal(shouldLockOnReturn(t0, t0 + LOCK_GRACE_MS), true);
  assert.equal(shouldLockOnReturn(t0, t0 + 10 * 60_000), true);
});

test("a clock that moved backwards locks, because the time away cannot be trusted", () => {
  assert.equal(shouldLockOnReturn(2_000_000, 1_000_000), true);
});

test("unlocking works with a fingerprint, face or the phone's own PIN", async () => {
  let asked: unknown;
  const result = await tryUnlock(auth({ authenticateAsync: async (options) => { asked = options; return { success: true }; } }));
  assert.equal(result, "ok");
  const options = asked as { disableDeviceFallback?: boolean; promptMessage?: string };
  assert.notEqual(options.disableDeviceFallback, true); // the phone PIN stays available, so a changed fingerprint cannot lock the owner out
  assert.ok(options.promptMessage);
});

test("cancelling, failing and a phone without any lock are told apart", async () => {
  assert.equal(await tryUnlock(auth({ authenticateAsync: async () => ({ success: false, error: "user_cancel" }) })), "cancelled");
  assert.equal(await tryUnlock(auth({ authenticateAsync: async () => ({ success: false, error: "app_cancel" }) })), "cancelled");
  assert.equal(await tryUnlock(auth({ authenticateAsync: async () => ({ success: false, error: "authentication_failed" }) })), "failed");
  assert.equal(await tryUnlock(auth({ isEnrolledAsync: async () => false })), "unavailable");
  assert.equal(await tryUnlock(auth({ hasHardwareAsync: async () => false })), "unavailable");
  assert.equal(await tryUnlock(auth({ authenticateAsync: async () => { throw new Error("native"); } })), "failed");
});

test("the lock can only be turned on when the phone has a way to unlock it", async () => {
  assert.equal(await canTurnOn(auth()), true);
  assert.equal(await canTurnOn(auth({ isEnrolledAsync: async () => false })), false);
  assert.equal(await canTurnOn(auth({ hasHardwareAsync: async () => { throw new Error("x"); } })), false);
});

test("turning the lock on needs one successful unlock first", async () => {
  const storage = memory();
  const settings = createLockSettings(storage);
  assert.equal(await enableLock(auth({ authenticateAsync: async () => ({ success: false, error: "user_cancel" }) }), settings), "cancelled");
  assert.equal(await settings.isEnabled(), false);
  assert.equal(await enableLock(auth({ authenticateAsync: async () => ({ success: false, error: "authentication_failed" }) }), settings), "failed");
  assert.equal(await settings.isEnabled(), false);
  assert.equal(await enableLock(auth({ isEnrolledAsync: async () => false }), settings), "unavailable");
  assert.equal(await settings.isEnabled(), false);
  assert.equal(await enableLock(auth(), settings), "on");
  assert.equal(await settings.isEnabled(), true);
});

test("if the setting cannot be saved the lock is reported as failed, not on", async () => {
  const broken = { setEnabled: async () => { throw new Error("keystore full"); } };
  assert.equal(await enableLock(auth(), broken), "failed");
});
