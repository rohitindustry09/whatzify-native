import assert from "node:assert/strict";
import { test } from "node:test";
import { enablePush, pushNotice, screenFromData, type NotificationsApi } from "./push";

type Fake = NotificationsApi & { asked: number; channels: string[]; tokenCalls: Array<{ projectId: string }>; order: string[] };
const fake = (over: Partial<NotificationsApi> & { granted?: boolean; canAskAgain?: boolean; grantsWhenAsked?: boolean } = {}): Fake => {
  const f: Fake = {
    asked: 0, channels: [], tokenCalls: [], order: [],
    getPermissionsAsync: over.getPermissionsAsync ?? (async () => ({ granted: over.granted ?? false, canAskAgain: over.canAskAgain ?? true })),
    requestPermissionsAsync: over.requestPermissionsAsync ?? (async () => { f.asked++; return { granted: over.grantsWhenAsked ?? true }; }),
    getExpoPushTokenAsync: over.getExpoPushTokenAsync ?? (async (options) => { f.order.push("token"); f.tokenCalls.push(options); return { data: "ExponentPushToken[abcdefghijkl]" }; }),
    setNotificationChannelAsync: over.setNotificationChannelAsync ?? (async (id) => { f.order.push("channel"); f.channels.push(id); }),
  };
  return f;
};
const setup = (notifications: NotificationsApi, over: { platform?: string; projectId?: string | null } = {}) =>
  ({ notifications, platform: over.platform ?? "android", projectId: over.projectId === undefined ? "proj-123" : over.projectId, highImportance: 4 });
const accepted = async () => ({ ok: true as const });

test("turning notifications on asks permission, gets the address and gives it to the server", async () => {
  const n = fake();
  let sent: string | null = null;
  const result = await enablePush(setup(n), async (token) => { sent = token; return { ok: true }; });
  assert.equal(result, "on");
  assert.equal(n.asked, 1);
  assert.equal(sent, "ExponentPushToken[abcdefghijkl]");
  assert.deepEqual(n.tokenCalls, [{ projectId: "proj-123" }]);
});

test("a phone that already allowed notifications is not asked again", async () => {
  const n = fake({ granted: true });
  assert.equal(await enablePush(setup(n), accepted), "on");
  assert.equal(n.asked, 0);
});

test("a refusal is reported, and a phone that will not ask again is told to use its settings", async () => {
  assert.equal(await enablePush(setup(fake({ grantsWhenAsked: false })), accepted), "denied");
  const blocked = fake({ canAskAgain: false });
  assert.equal(await enablePush(setup(blocked), accepted), "blocked");
  assert.equal(blocked.asked, 0);
});

test("without an Expo project the phone is not even asked for permission", async () => {
  const n = fake();
  assert.equal(await enablePush(setup(n, { projectId: null }), accepted), "not_set_up");
  assert.equal(n.asked, 0);
});

test("the Android channel is made before the address is requested, and only on Android", async () => {
  const android = fake();
  await enablePush(setup(android, { platform: "android" }), accepted);
  assert.deepEqual(android.channels, ["default"]);
  assert.deepEqual(android.order, ["channel", "token"]); // the channel first, or the first alert on Android has no sound
  const ios = fake();
  await enablePush(setup(ios, { platform: "ios" }), accepted);
  assert.deepEqual(ios.channels, []);
});

test("a phone that cannot get an address (emulator, no Google services) is reported as unavailable", async () => {
  const n = fake({ getExpoPushTokenAsync: async () => { throw new Error("no play services"); } });
  assert.equal(await enablePush(setup(n), accepted), "unavailable");
  const permissionFails = fake({ getPermissionsAsync: async () => { throw new Error("native"); } });
  assert.equal(await enablePush(setup(permissionFails), accepted), "unavailable");
});

test("a build without the Google push key says so, instead of blaming the phone", async () => {
  for (const message of [
    "Fetching the token failed: Default FirebaseApp is not initialized in this process com.ryul_ez.whatzifynative. Make sure to call FirebaseApp.initializeApp(Context) first.",
    "Make sure to complete the guide at https://docs.expo.dev/push-notifications/fcm-credentials/",
    "FCM service not available: missing google-services.json",
  ]) {
    const n = fake({ getExpoPushTokenAsync: async () => { throw new Error(message); } });
    assert.equal(await enablePush(setup(n), accepted), "no_firebase", message);
  }
  const other = fake({ getExpoPushTokenAsync: async () => { throw new Error("SERVICE_NOT_AVAILABLE"); } });
  assert.equal(await enablePush(setup(other), accepted), "unavailable");
  const notAnError = fake({ getExpoPushTokenAsync: async () => { throw "boom"; } });
  assert.equal(await enablePush(setup(notAnError), accepted), "unavailable");
});

test("what the server answers decides the result", async () => {
  assert.equal(await enablePush(setup(fake()), async () => ({ ok: false, reason: "unauthorized" })), "unauthorized");
  assert.equal(await enablePush(setup(fake()), async () => ({ ok: false, reason: "network" })), "offline");
  assert.equal(await enablePush(setup(fake()), async () => ({ ok: false, reason: "server" })), "failed");
  assert.equal(await enablePush(setup(fake()), async () => { throw new Error("x"); }), "failed");
});

test("a tapped notification only ever opens the chats or the update notice", () => {
  assert.equal(screenFromData({ screen: "chats" }), "chats");
  assert.equal(screenFromData({ screen: "update" }), "update");
  for (const other of [{ screen: "orders" }, { screen: "../x" }, {}, null, undefined, "chats", 5, []]) assert.equal(screenFromData(other), null);
});

test("every result has a plain sentence for the owner, and success has none", () => {
  assert.equal(pushNotice("on"), null);
  for (const r of ["denied", "blocked", "not_set_up", "no_firebase", "unavailable", "offline", "failed", "unauthorized"] as const) assert.ok((pushNotice(r) ?? "").length > 10, r);
});

test("the missing-key sentence tells the owner what to do next", () => {
  const sentence = pushNotice("no_firebase") ?? "";
  assert.match(sentence, /google-services\.json/);
  assert.match(sentence, /build/i);
});
