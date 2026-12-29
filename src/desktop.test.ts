import assert from "node:assert/strict";
import { test } from "node:test";
import { createDesktopAlerts, deviceWords, isWide } from "./desktop";
import { assertSafeBaseUrl } from "./api";

test("a sentence about this phone says computer in the desktop program, and stays as it is on a phone", () => {
  assert.equal(deviceWords("This phone was signed out. Link it again with a new code.", true), "This computer was signed out. Link it again with a new code.");
  assert.equal(deviceWords("Unlink this phone?", true), "Unlink this computer?");
  assert.equal(deviceWords("This phone was signed out.", false), "This phone was signed out.");
  assert.equal(deviceWords("Phones and phone", true), "Phones and computer"); // only the whole word
});

test("the wide layout is only for the desktop program, and only when there is room for two panes", () => {
  assert.equal(isWide(1200, true), true);
  assert.equal(isWide(700, true), false);
  assert.equal(isWide(1200, false), false); // a tablet or the browser preview keeps the phone's layout
});

test("alerts on the computer are on until you switch them off, and the choice is kept", async () => {
  const kept = new Map<string, string>();
  const storage = { getItemAsync: async (k: string) => kept.get(k) ?? null, setItemAsync: async (k: string, v: string) => { kept.set(k, v); }, deleteItemAsync: async (k: string) => { kept.delete(k); } };
  const alerts = createDesktopAlerts(storage);
  assert.equal(await alerts.isOn(), true);
  await alerts.set(false);
  assert.equal(await createDesktopAlerts(storage).isOn(), false);
  await alerts.set(true);
  assert.equal(await alerts.isOn(), true);
});

test("the desktop program's own address is accepted, and nothing that only looks like it", () => {
  assert.equal(assertSafeBaseUrl("whatzify://app"), "whatzify://app");
  for (const bad of ["whatzify://other", "whatzify://app.evil.example", "whatzify://app/x", "other://app"]) assert.throws(() => assertSafeBaseUrl(bad), /server address/i, bad);
});
