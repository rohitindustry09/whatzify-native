const test = require("node:test");
const assert = require("node:assert/strict");
const { createAlerts, tokenOf } = require("../lib/alerts");

const TOKEN = "wzm_" + "a".repeat(43);
const chat = (waId, unread, at = "2026-12-29T10:00:00Z") => ({ waId, unread, at, name: "Asha", preview: "secret words" });

function setUp() {
  const world = { token: TOKEN, on: true, front: false, marker: "1", chats: [], status: 200, now: 1_000_000, asked: [], shown: [] };
  const alerts = createAlerts({
    token: async () => world.token, enabled: async () => world.on, inFront: () => world.front, now: () => world.now,
    ask: async (path, token) => {
      world.asked.push(path);
      if (world.status === 0) throw new Error("offline");
      return { status: world.status, body: path.startsWith("/api/m/pulse") ? { ok: true, marker: world.marker } : { ok: true, chats: world.chats } };
    },
    show: (alert) => world.shown.push(alert),
  });
  const change = async (chats) => { world.chats = chats; world.marker += "x"; world.now += 120_000; await alerts.tick(); };
  return { world, alerts, change };
}

test("chats already waiting when the app starts are not announced", async () => {
  const { world, alerts } = setUp();
  world.chats = [chat("1", 3)];
  await alerts.tick();
  assert.deepEqual(world.shown, []);
});

test("a chat that newly needs a person is announced once, without the customer's name or words", async () => {
  const { world, alerts, change } = setUp();
  await alerts.tick();
  await change([chat("1", 1)]);
  await change([chat("1", 1)]);
  assert.equal(world.shown.length, 1);
  assert.equal(world.shown[0].title, "A customer needs a person");
  assert.ok(!/Asha|secret/.test(JSON.stringify(world.shown)));
});

test("a new message in a chat you handle is announced, reading it is not", async () => {
  const { world, alerts, change } = setUp();
  world.chats = [chat("1", 1)];
  await alerts.tick();
  await change([chat("1", 2)]);
  assert.deepEqual(world.shown.map((a) => a.title), ["New customer message"]);
  await change([chat("1", 0)]);
  await change([chat("1", 1)]);
  assert.equal(world.shown.length, 2);
});

test("nothing is asked for the chats while nothing changed", async () => {
  const { world, alerts } = setUp();
  await alerts.tick(); await alerts.tick(); await alerts.tick();
  assert.equal(world.asked.filter((p) => p.startsWith("/api/m/chats")).length, 1);
});

test("a busy chat does not buzz every time", async () => {
  const { world, alerts, change } = setUp();
  world.chats = [chat("1", 1)];
  await alerts.tick();
  await change([chat("1", 2)]);
  for (const n of [3, 4, 5]) { world.chats = [chat("1", n)]; world.marker += "y"; world.now += 1_000; await alerts.tick(); }
  assert.equal(world.shown.length, 1);
});

test("no alert while you look at the app, when it is switched off, or when not linked", async () => {
  const { world, alerts, change } = setUp();
  await alerts.tick();
  world.front = true; await change([chat("1", 1)]);
  world.front = false; world.on = false; await change([chat("1", 2)]);
  world.token = null; await change([chat("1", 3)]);
  assert.deepEqual(world.shown, []);
  const before = world.asked.length;
  await alerts.tick();
  assert.equal(world.asked.length, before); // not linked: the server is not asked at all
});

test("another store's sign-in starts afresh", async () => {
  const { world, alerts, change } = setUp();
  await alerts.tick();
  world.token = "wzm_" + "b".repeat(43);
  await change([chat("9", 4)]);
  assert.deepEqual(world.shown, []);
});

test("an unreachable server or a refused sign-in is quiet, and a change is found afterwards", async () => {
  const { world, alerts, change } = setUp();
  await alerts.tick();
  world.status = 0; await change([chat("1", 1)]);
  world.status = 401; await change([chat("1", 1)]);
  assert.deepEqual(world.shown, []);
  world.status = 200; await change([chat("1", 1)]);
  assert.equal(world.shown.length, 1);
});

test("two looks at the same time become one", async () => {
  const { world, alerts } = setUp();
  await Promise.all([alerts.tick(), alerts.tick()]);
  assert.equal(world.asked.length, 2); // one pulse, one list
});

test("the token is read only from a sign-in that looks right", () => {
  assert.equal(tokenOf(JSON.stringify({ token: TOKEN })), TOKEN);
  for (const bad of [null, "", "{", "[]", JSON.stringify({ token: "x" }), JSON.stringify({ token: 5 })]) assert.equal(tokenOf(bad), null);
});
