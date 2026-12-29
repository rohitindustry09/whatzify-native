import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSafeBaseUrl, createApi } from "./api";

type Call = { url: string; init: RequestInit };
const BASE = "https://whatzify.example";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const apiWith = (respond: (call: Call) => Response | Promise<Response>, over: { timeoutMs?: number; baseUrl?: string } = {}) => {
  const calls: Call[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  return { api: createApi({ baseUrl: over.baseUrl ?? BASE, fetchFn, timeoutMs: over.timeoutMs ?? 1000, retryAfterMs: [1, 1] }), calls };
};

test("pairing sends the code and phone name as JSON and returns the token", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, token: "wzm_x", shop: "s.myshopify.com", deviceId: "d1", deviceName: "My phone" }));
  const result = await api.pair("ABCD-EFGH", "My phone");
  assert.deepEqual(result, { ok: true, token: "wzm_x", shop: "s.myshopify.com", deviceId: "d1", deviceName: "My phone" });
  assert.equal(calls[0]?.url, `${BASE}/api/m/pair`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { code: "ABCD-EFGH", deviceName: "My phone" });
});

test("a wrong code, a rate limit and a server error each give their own reason", async () => {
  assert.deepEqual(await apiWith(() => json(401, { ok: false, error: "invalid_code" })).api.pair("ABCD-EFGH", "p"), { ok: false, reason: "invalid_code" });
  assert.deepEqual(await apiWith(() => json(429, { ok: false }, { "retry-after": "120" })).api.pair("ABCD-EFGH", "p"), { ok: false, reason: "rate_limited", retryAfterSec: 120 });
  assert.deepEqual(await apiWith(() => json(500, { ok: false })).api.pair("ABCD-EFGH", "p"), { ok: false, reason: "server" });
});

test("no connection, a timeout and a garbled answer never throw", async () => {
  assert.deepEqual(await apiWith(() => { throw new TypeError("Network request failed"); }).api.pair("ABCD-EFGH", "p"), { ok: false, reason: "network" });
  const hang = apiWith((call) => new Promise<Response>((_, reject) => call.init.signal?.addEventListener("abort", () => reject(new Error("aborted")))), { timeoutMs: 20 });
  assert.deepEqual(await hang.api.pair("ABCD-EFGH", "p"), { ok: false, reason: "network" });
  const garbled = apiWith(() => new Response("<html>oops</html>", { status: 200 }));
  assert.deepEqual(await garbled.api.pair("ABCD-EFGH", "p"), { ok: false, reason: "server" });
  const incomplete = apiWith(() => json(200, { ok: true })); // success without a token is not success
  assert.deepEqual(await incomplete.api.pair("ABCD-EFGH", "p"), { ok: false, reason: "server" });
});

test("ping sends the token in the Authorization header, never in the address", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, shop: "s.myshopify.com", deviceName: "My phone", serverTime: "2026-12-15T10:00:00.000Z" }));
  assert.deepEqual(await api.ping("wzm_secret"), { ok: true, shop: "s.myshopify.com", deviceName: "My phone" });
  const headers = calls[0]?.init.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer wzm_secret");
  assert.ok(!calls[0]?.url.includes("wzm_secret"));
});

test("ping tells a signed-out phone apart from a server that cannot be reached", async () => {
  assert.deepEqual(await apiWith(() => json(401, { ok: false, error: "unauthorized" })).api.ping("wzm_x"), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("offline"); }).api.ping("wzm_x"), { ok: false, reason: "network" });
  assert.deepEqual(await apiWith(() => json(502, {})).api.ping("wzm_x"), { ok: false, reason: "server" });
});

test("unlink counts as done when the server says yes, or says the token was already dead", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true }));
  assert.deepEqual(await api.unlink("wzm_x"), { ok: true });
  assert.equal(calls[0]?.url, `${BASE}/api/m/unlink`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.unlink("wzm_x"), { ok: true });
  assert.deepEqual(await apiWith(() => { throw new TypeError("offline"); }).api.unlink("wzm_x"), { ok: false, reason: "network" });
});

test("a trailing slash on the server address is harmless", async () => {
  const { api, calls } = apiWith(() => json(401, {}), { baseUrl: `${BASE}/` });
  await api.pair("ABCD-EFGH", "p");
  assert.equal(calls[0]?.url, `${BASE}/api/m/pair`);
});

test("the server address must be https, except for a computer on your own network while developing", () => {
  assert.equal(assertSafeBaseUrl("https://whatzify.rentpr.in"), "https://whatzify.rentpr.in");
  assert.equal(assertSafeBaseUrl("https://whatzify.rentpr.in/"), "https://whatzify.rentpr.in");
  for (const dev of ["http://localhost:3000", "http://127.0.0.1:3000", "http://10.0.2.2:3000", "http://192.168.1.20:3000", "http://172.16.0.5:3000"]) {
    assert.equal(assertSafeBaseUrl(dev), dev);
  }
  for (const bad of ["http://whatzify.rentpr.in", "http://evil.example", "ftp://x.example", "whatzify.rentpr.in", "", "http://192.168.1.20.evil.example"]) {
    assert.throws(() => assertSafeBaseUrl(bad), /server address/i, `accepted ${bad}`);
  }
});

test("a released app refuses plain http even for a local address; a development build allows it", () => {
  const flags = globalThis as { __DEV__?: boolean };
  const before = flags.__DEV__;
  try {
    flags.__DEV__ = false;
    assert.throws(() => assertSafeBaseUrl("http://192.168.1.20:3000"), /https/i);
    assert.equal(assertSafeBaseUrl("https://whatzify.example/"), "https://whatzify.example");
    flags.__DEV__ = true;
    assert.equal(assertSafeBaseUrl("http://192.168.1.20:3000/"), "http://192.168.1.20:3000");
  } finally {
    flags.__DEV__ = before;
  }
});

test("a redirect is never followed, so the token cannot be sent somewhere else", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, shop: "s.myshopify.com", deviceName: "p" }));
  await api.ping("wzm_x");
  assert.equal(calls[0]?.init.redirect, "error");
});

const SUMMARY = { waId: "919876543210", name: "Asha", preview: "hello", unread: 2, pinned: false, aiMode: "human", status: "open", at: "2026-12-15T10:00:00.000Z", tags: ["vip"], phone: "919876543210" };

test("the chat list is asked for with the filter and search encoded, and carries the token in the header only", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, filter: "unread", q: "a&b #1", totalUnread: 2, chats: [SUMMARY] }));
  const result = await api.chats("wzm_x", "unread", "a&b #1");
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats?f=unread&q=${encodeURIComponent("a&b #1")}`);
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_x");
  assert.equal(calls[0]?.url.includes("wzm_x"), false);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.totalUnread, 2);
    assert.deepEqual(result.chats, [SUMMARY]);
  }
});

test("a chat list that arrives garbled is a server problem, and one row that is not usable is dropped, not shown broken", async () => {
  const garbled = apiWith(() => json(200, { ok: true, chats: "nope" }));
  assert.deepEqual(await garbled.api.chats("wzm_x", "all", ""), { ok: false, reason: "server" });
  const mixed = apiWith(() => json(200, { ok: true, filter: "all", q: "", totalUnread: 0, chats: [SUMMARY, { name: "no id" }, null, 7] }));
  const result = await mixed.api.chats("wzm_x", "all", "");
  assert.ok(result.ok);
  if (result.ok) assert.equal(result.chats.length, 1);
});

test("a signed-out phone, being offline and a broken server each have their own reason for the chat list", async () => {
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.chats("wzm_x", "all", ""), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("offline"); }).api.chats("wzm_x", "all", ""), { ok: false, reason: "network" });
  assert.deepEqual(await apiWith(() => json(502, {})).api.chats("wzm_x", "all", ""), { ok: false, reason: "server" });
});

test("opening a chat encodes its id, returns the person and messages, and reports a missing chat as not found", async () => {
  const contact = { waId: "919876543210", name: "Asha", aiMode: "ai", status: "open", archived: false, pinned: false, blocked: false, optedOut: false, tags: [], notes: "", reason: "", since: "2026-12-01T00:00:00.000Z", phone: "919876543210" };
  const message = { id: "m1", role: "user", body: "hi", status: "sent", source: "customer", createdAt: "2026-12-15T10:00:00.000Z", cards: [] };
  const { api, calls } = apiWith(() => json(200, { ok: true, contact, messages: [message, { nope: true }] }));
  const result = await api.chat("wzm_x", "a/b?c");
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/${encodeURIComponent("a/b?c")}`);
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.contact.name, "Asha");
    assert.deepEqual(result.messages.map((m) => m.id), ["m1"]); // the unusable row is dropped
  }
  const call = { id: "c1", incoming: true, video: false, missed: true, title: "Missed voice call", detail: "Not answered", at: "2026-12-08T10:00:00.000Z" };
  const withCalls = await apiWith(() => json(200, { ok: true, contact: { waId: "1" }, messages: [], calls: [call, { id: "broken" }] })).api.chat("wzm_x", "1");
  assert.deepEqual(withCalls.ok && withCalls.calls, [call]);
  const olderServer = await apiWith(() => json(200, { ok: true, contact: { waId: "1" }, messages: [] })).api.chat("wzm_x", "1");
  assert.deepEqual(olderServer.ok && olderServer.calls, []); // a server that does not know calls yet
  assert.deepEqual(await apiWith(() => json(404, { ok: false, error: "not_found" })).api.chat("wzm_x", "1"), { ok: false, reason: "not_found" });
  assert.deepEqual(await apiWith(() => json(401, {})).api.chat("wzm_x", "1"), { ok: false, reason: "unauthorized" });
});

test("the pulse returns the marker, and nothing else is trusted", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, marker: "3:99:1:0:2", serverTime: "x" }));
  assert.deepEqual(await api.pulse("wzm_x"), { ok: true, marker: "3:99:1:0:2" });
  assert.equal(calls[0]?.url, `${BASE}/api/m/pulse`);
  assert.deepEqual(await apiWith(() => json(200, { ok: true })).api.pulse("wzm_x"), { ok: false, reason: "server" });
});

test("an action is posted to the chat's own address with the token in the header, and success is ok", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true }));
  assert.deepEqual(await api.act("wzm_x", "9198 76", { type: "send", text: "Your order ships today" }), { ok: true });
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/9198%2076/action`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { type: "send", text: "Your order ships today" });
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_x");
});

test("an action the server refuses brings its reason; the other outcomes each have their own reason", async () => {
  assert.deepEqual(await apiWith(() => json(422, { ok: false, error: "This contact is blocked. Unblock them first." })).api.act("t", "1", { type: "read" }),
    { ok: false, reason: "refused", message: "This contact is blocked. Unblock them first." });
  assert.deepEqual(await apiWith(() => json(422, {})).api.act("t", "1", { type: "read" }), { ok: false, reason: "refused", message: "That could not be done." });
  assert.deepEqual(await apiWith(() => json(404, { ok: false })).api.act("t", "1", { type: "read" }), { ok: false, reason: "not_found" });
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.act("t", "1", { type: "read" }), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => json(429, { ok: false }, { "retry-after": "30" })).api.act("t", "1", { type: "read" }), { ok: false, reason: "rate_limited", retryAfterSec: 30 });
  assert.deepEqual(await apiWith(() => json(400, { ok: false })).api.act("t", "1", { type: "read" }), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => json(500, { ok: false })).api.act("t", "1", { type: "read" }), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("offline"); }).api.act("t", "1", { type: "read" }), { ok: false, reason: "network" });
  assert.deepEqual(await apiWith(() => json(200, { ok: false })).api.act("t", "1", { type: "read" }), { ok: false, reason: "server" }); // 200 without ok:true is not success
});

test("a refusal's reason is cut to a sensible length", async () => {
  const result = await apiWith(() => json(422, { ok: false, error: "E".repeat(900) })).api.act("t", "1", { type: "read" });
  assert.equal(result.ok, false);
  if (!result.ok && result.reason === "refused") assert.ok(result.message.length <= 200);
});

test("the unread count of a chat is read from the server's answer", async () => {
  const body = { ok: true, contact: { waId: "1", name: "Asha", aiMode: "ai", status: "open", unread: 4 }, messages: [] };
  const result = await apiWith(() => json(200, body)).api.chat("t", "1");
  assert.equal(result.ok && result.contact.unread, 4);
  const noCount = await apiWith(() => json(200, { ...body, contact: { ...body.contact, unread: "lots" } })).api.chat("t", "1");
  assert.equal(noCount.ok && noCount.contact.unread, 0);
});

test("home is read with the token, and what the server sends is checked before it is trusted", async () => {
  const { api, calls } = apiWith(() => json(200, {
    ok: true, status: "CONNECTED", phone: "919800000001", open: 3, unread: 5, human: 1, received: 12, aiReplies: 9, agentReplies: 2, carts: 4,
    recent: [{ waId: "1", name: "Asha", preview: "hi", unread: 2, aiMode: "ai" }, { name: "no id" }, "junk"],
  }));
  const result = await api.home("wzm_t");
  assert.equal(calls[0]?.url, `${BASE}/api/m/home`);
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_t");
  assert.deepEqual(result, {
    ok: true, status: "CONNECTED", phone: "919800000001", open: 3, unread: 5, human: 1, received: 12, aiReplies: 9, agentReplies: 2, carts: 4,
    recent: [{ waId: "1", name: "Asha", preview: "hi", unread: 2, aiMode: "ai" }],
  });
  const odd = await apiWith(() => json(200, { ok: true, open: "many", recent: "none" })).api.home("t");
  assert.deepEqual(odd, { ok: true, status: "IDLE", phone: null, open: 0, unread: 0, human: 0, received: 0, aiReplies: 0, agentReplies: 0, carts: 0, recent: [] });
});

test("the page calls each give their own reason when signed out, offline or failing", async () => {
  for (const call of [(a: ReturnType<typeof apiWith>["api"]) => a.home("t"), (a: ReturnType<typeof apiWith>["api"]) => a.whatsapp("t"), (a: ReturnType<typeof apiWith>["api"]) => a.orders("t", { q: "", days: 7, status: "all" })]) {
    assert.deepEqual(await call(apiWith(() => json(401, { ok: false })).api), { ok: false, reason: "unauthorized" });
    assert.deepEqual(await call(apiWith(() => { throw new TypeError("offline"); }).api), { ok: false, reason: "network" });
    assert.deepEqual(await call(apiWith(() => json(500, { ok: false })).api), { ok: false, reason: "server" });
    assert.deepEqual(await call(apiWith(() => json(200, { ok: false })).api), { ok: false, reason: "server" });
  }
});

test("the WhatsApp state is read tidily, with a default for anything missing", async () => {
  const { api, calls } = apiWith(() => json(200, {
    ok: true, status: "RECONNECTING", phone: "919800000001", linked: true, error: null, lastConnectedAt: "2026-12-15T09:00:00.000Z", lastInboundAt: null, lastOutboundAt: 5,
    queued: 2, failed: 1, workerDown: false, commandPending: true,
    disconnects: [{ at: "2026-12-15T08:00:00.000Z", code: 428, reason: "Connection closed" }, { reason: "no time" }, 7],
    lastFailure: { error: "not on WhatsApp", at: "2026-12-15T07:00:00.000Z" },
  }));
  const result = await api.whatsapp("t");
  assert.equal(calls[0]?.url, `${BASE}/api/m/whatsapp`);
  assert.deepEqual(result, {
    ok: true, status: "RECONNECTING", phone: "919800000001", linked: true, error: null, lastConnectedAt: "2026-12-15T09:00:00.000Z", lastInboundAt: null, lastOutboundAt: null,
    queued: 2, failed: 1, workerDown: false, commandPending: true,
    disconnects: [{ at: "2026-12-15T08:00:00.000Z", code: 428, reason: "Connection closed" }],
    lastFailure: { error: "not on WhatsApp", at: "2026-12-15T07:00:00.000Z" },
  });
});

test("a WhatsApp command is posted as JSON, and success is ok", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true }));
  assert.deepEqual(await api.whatsappCommand("t", "restart"), { ok: true });
  assert.equal(calls[0]?.url, `${BASE}/api/m/whatsapp/command`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { intent: "restart" });
  assert.deepEqual(await apiWith(() => json(429, { ok: false }, { "retry-after": "30" })).api.whatsappCommand("t", "start"), { ok: false, reason: "rate_limited", retryAfterSec: 30 });
  assert.deepEqual(await apiWith(() => json(400, { ok: false })).api.whatsappCommand("t", "stop"), { ok: false, reason: "server" });
});

test("orders are asked for with the search, period and status in the address, all encoded", async () => {
  const { api, calls } = apiWith(() => json(200, {
    ok: true, q: "a&b", days: 7, status: "shipped", error: null, total: 2, capped: false, counts: { all: 2, shipped: 1, bad: "x" },
    orders: [
      { id: "gid://shopify/Order/1", name: "#1", placed: "2026-12-14", customer: "Asha", phone: "+91", email: "a@b.c", payment: "paid", fulfillment: "returned", note: "This shipment has been Returned", why: { status: "The courier's note says the parcel was returned to you.", confirmation: "Sent 14 Dec.", shipping: 5, review: "Not asked." }, items: "Diya x2", total: "100 INR",
        conf: { status: "SENT", detail: "ok" }, answer: "CONFIRMED", ship: null },
      { name: "no id" },
    ],
  }));
  const result = await api.orders("t", { q: "a&b", days: 7, status: "shipped" });
  assert.equal(calls[0]?.url, `${BASE}/api/m/orders?q=a%26b&days=7&status=shipped`);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.orders.length, 1);
  assert.deepEqual(result.orders[0]?.conf, { status: "SENT", detail: "ok" });
  assert.equal(result.orders[0]?.ship, null);
  assert.equal(result.counts.shipped, 1);
  assert.deepEqual(result.orders[0]?.why, { status: "The courier's note says the parcel was returned to you.", confirmation: "Sent 14 Dec.", shipping: "", review: "Not asked." });
  assert.deepEqual([result.orders[0]?.fulfillment, result.orders[0]?.note], ["returned", "This shipment has been Returned"]);
  assert.equal(result.counts.bad, undefined);
  await apiWith(() => json(200, { ok: true, orders: [] })).api.orders("t", { q: "", days: null, status: "all" });
  const all = apiWith(() => json(200, { ok: true, orders: [] }));
  await all.api.orders("t", { q: "", days: null, status: "all" });
  assert.equal(all.calls[0]?.url, `${BASE}/api/m/orders?q=&days=all&status=all`);
});

test("an order message is sent by id, and the server's sentence comes back whether or not it worked", async () => {
  const sent = apiWith(() => json(200, { ok: true, message: "Message sent." }));
  assert.deepEqual(await sent.api.orderAction("t", "send_confirmation", "gid://shopify/Order/1"), { ok: true, message: "Message sent." });
  assert.equal(sent.calls[0]?.url, `${BASE}/api/m/orders/action`);
  assert.deepEqual(JSON.parse(String(sent.calls[0]?.init.body)), { intent: "send_confirmation", orderId: "gid://shopify/Order/1" });
  assert.deepEqual(await apiWith(() => json(200, { ok: false, message: "Skipped: opted out." })).api.orderAction("t", "send_shipping", "gid://shopify/Order/1"), { ok: false, reason: "refused", message: "Skipped: opted out." });
  assert.deepEqual(await apiWith(() => json(429, { ok: false })).api.orderAction("t", "send_shipping", "gid://shopify/Order/1"), { ok: false, reason: "rate_limited" });
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.orderAction("t", "send_shipping", "gid://shopify/Order/1"), { ok: false, reason: "unauthorized" });
});

test("the assistant is read tidily and saved as text fields only", async () => {
  const { api, calls } = apiWith(() => json(200, {
    ok: true, version: 3, storeName: "TheBrasstown", autoResume: true, autoResumeMinutes: 45,
    cfg: { assistantName: "Maya", tone: "warm", language: "English", welcomeMessage: "", responseLength: "short", instructions: "Say Namaste.", sessionIdleMinutes: 10 },
    versions: [{ id: "v3", version: 3, at: "2026-12-15T09:00:00.000Z", name: "Maya" }, { version: 2 }],
  }));
  const result = await api.assistant("t");
  assert.equal(calls[0]?.url, `${BASE}/api/m/assistant`);
  assert.deepEqual(result, {
    ok: true, version: 3, storeName: "TheBrasstown", autoResume: true, autoResumeMinutes: 45,
    cfg: { assistantName: "Maya", tone: "warm", language: "English", welcomeMessage: "", responseLength: "short", instructions: "Say Namaste.", sessionIdleMinutes: 10 },
    versions: [{ id: "v3", version: 3, at: "2026-12-15T09:00:00.000Z", name: "Maya" }], resumeExcept: null,
  });
  const older = await apiWith(() => json(200, { ok: true, version: 1, storeName: "", cfg: { assistantName: "Maya" }, versions: [] })).api.assistant("t");
  assert.ok(older.ok);
  if (older.ok) { assert.equal(older.autoResume, false, "a server without auto-resume means it is off"); assert.equal(older.autoResumeMinutes, 30); }
  const junk = await apiWith(() => json(200, { ok: true, version: 1, storeName: "", autoResume: "yes", autoResumeMinutes: "soon", cfg: { assistantName: "Maya" }, versions: [] })).api.assistant("t");
  assert.ok(junk.ok);
  if (junk.ok) { assert.equal(junk.autoResume, false, "only a real true turns it on"); assert.equal(junk.autoResumeMinutes, 30); }
  const saved = apiWith(() => json(200, { ok: true, message: "Saved as version 4. Try it in the AI Playground." }));
  assert.deepEqual(await saved.api.assistantSave("t", { intent: "brand", storeName: "X" }), { ok: true, message: "Saved as version 4. Try it in the AI Playground." });
  assert.equal(saved.calls[0]?.init.method, "POST");
  assert.deepEqual(JSON.parse(String(saved.calls[0]?.init.body)), { intent: "brand", storeName: "X" });
  assert.deepEqual(await apiWith(() => json(200, { ok: false, message: "The assistant needs a name." })).api.assistantSave("t", { intent: "save" }), { ok: false, reason: "refused", message: "The assistant needs a name." });
  assert.deepEqual(await apiWith(() => json(429, { ok: false })).api.assistantSave("t", { intent: "save" }), { ok: false, reason: "rate_limited" });
});

test("cart reminders are read tidily, and an older server without them leaves the tab out", async () => {
  const base = { ok: true, rules: [], audience: {}, chat: {}, logs: [] };
  const cart = {
    kind: "abandoned_cart", title: "Abandoned cart reminders", when: "When a checkout is left", vars: ["name", 7, "cart_link"], enabled: true, template: "Hi", defaultTemplate: "Hello",
    delays: [30, "x", 1440, 2.5], fromHour: 9, toHour: 21, limits: { minMinutes: 15, maxMinutes: 10080, maxReminders: 3 },
  };
  const read = await apiWith(() => json(200, { ...base, cart })).api.automations("t");
  assert.equal(read.ok, true);
  if (read.ok) {
    assert.deepEqual(read.cart, {
      kind: "abandoned_cart", title: "Abandoned cart reminders", when: "When a checkout is left", vars: ["name", "cart_link"], enabled: true, template: "Hi", defaultTemplate: "Hello",
      delays: [30, 1440], fromHour: 9, toHour: 21, limits: { minMinutes: 15, maxMinutes: 10080, maxReminders: 3 },
    });
  }
  const older = await apiWith(() => json(200, base)).api.automations("t");
  assert.equal(older.ok && older.cart, null);
  const odd = await apiWith(() => json(200, { ...base, cart: { kind: "abandoned_cart", delays: [], limits: {} } })).api.automations("t");
  if (odd.ok) {
    assert.ok(odd.cart);
    assert.deepEqual(odd.cart?.delays, [30, 1440]); // nothing usable: the built-in times, never an empty list
    assert.deepEqual([odd.cart?.fromHour, odd.cart?.toHour, odd.cart?.limits.maxReminders], [9, 21, 3]);
  }
});

test("automations are read tidily and changed with text fields", async () => {
  const { api } = apiWith(() => json(200, {
    ok: true,
    rules: [{ kind: "order_confirmation", title: "Order confirmation", when: "On order", vars: ["name", 5], enabled: true, template: "Hi", defaultTemplate: "Hi" }, { title: "no kind" }],
    audience: { mode: "selected", numbersText: "+91", applyToChat: false },
    chat: { welcome: "w", welcomeDefault: "wd", detailsTemplate: "d", detailsDefault: "dd" },
    logs: [{ id: "L1", kind: "order_confirmation", title: "Order confirmation", order: "#1", to: "9198", status: "FAILED", detail: "no phone", at: "2026-12-15T09:00:00.000Z" }, { kind: "x" }],
  }));
  const result = await api.automations("t");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.rules, [{ kind: "order_confirmation", title: "Order confirmation", when: "On order", vars: ["name"], enabled: true, template: "Hi", defaultTemplate: "Hi" }]);
  assert.deepEqual(result.audience, { mode: "selected", numbersText: "+91", applyToChat: false });
  assert.equal(result.logs.length, 1);
  const changed = apiWith(() => json(200, { ok: true, message: "Saved. This automation is ON." }));
  assert.deepEqual(await changed.api.automationsAction("t", { intent: "save", kind: "order_confirmation", template: "Hi", enabled: "on" }), { ok: true, message: "Saved. This automation is ON." });
  assert.equal(changed.calls[0]?.url, `${BASE}/api/m/automations`);
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.automations("t"), { ok: false, reason: "unauthorized" });
});

test("the playground is read tidily and sent with a longer wait, because the assistant can be slow", async () => {
  const read = apiWith(() => json(200, {
    ok: true, profiles: [{ id: "new", label: "New customer" }, { label: "no id" }], profile: { id: "new", name: "Priya" }, scenarios: ["Show me your products", 5],
    messages: [{ id: "m1", role: "user", body: "hi", status: "read", createdAt: "2026-12-16T09:00:00.000Z" }, { id: "m2", role: "assistant", body: "Namaste!", status: "read", createdAt: "2026-12-16T09:00:01.000Z" }, { body: "no id" }],
    lastIntent: "greeting", lastSource: "model", memory: "Interested in diyas", cart: [{ title: "Diya", variantTitle: "Default", qty: 2, price: "100", currency: "INR", url: "https://s/p" }, { qty: "x" }],
  }));
  const result = await read.api.playground("t", "new");
  assert.equal(read.calls[0]?.url, `${BASE}/api/m/playground?p=new`);
  assert.deepEqual(result, {
    ok: true, profiles: [{ id: "new", label: "New customer" }], profile: { id: "new", name: "Priya" }, scenarios: ["Show me your products"],
    messages: [{ id: "m1", role: "user", body: "hi", status: "read", createdAt: "2026-12-16T09:00:00.000Z" }, { id: "m2", role: "assistant", body: "Namaste!", status: "read", createdAt: "2026-12-16T09:00:01.000Z" }],
    lastIntent: "greeting", lastSource: "model", memory: "Interested in diyas", cart: [{ title: "Diya", variantTitle: "Default", qty: 2, price: "100", currency: "INR", url: "https://s/p" }],
  });
  const sent = apiWith(() => json(200, { ok: true }));
  assert.deepEqual(await sent.api.playgroundAct("t", { intent: "send", profile: "new", text: "hello" }), { ok: true });
  assert.deepEqual(JSON.parse(String(sent.calls[0]?.init.body)), { intent: "send", profile: "new", text: "hello" });
  assert.deepEqual(await apiWith(() => json(200, { ok: false })).api.playgroundAct("t", { intent: "send", profile: "new", text: " " }), { ok: false, reason: "refused" });
  assert.deepEqual(await apiWith(() => json(429, { ok: false })).api.playgroundAct("t", { intent: "send", profile: "new", text: "x" }), { ok: false, reason: "rate_limited" });
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.playground("t", "new"), { ok: false, reason: "unauthorized" });
});

test("reviews are read tidily, and stopping the waiting messages uses the sentence the server gives", async () => {
  const read = apiWith(() => json(200, {
    ok: true, days: 30, error: null, capped: false, storeName: "TheBrasstown", connected: true, whatsappReady: true, queue: { waiting: 2, next: "2026-12-16T11:00:00.000Z", last: null },
    cfg: { autoEnabled: true, autoSince: "2026-12-01T00:00:00.000Z", delayDays: 7, sendFromHour: 10, sendToHour: 19, dailyCap: 150, hasReviewLink: true },
    rows: [{ id: "o1", order: "#1001", customer: "Asha", phone: "+91", product: "Diya", more: 1, deliveredAt: "2026-12-10T10:00:00.000Z", estimated: false, ask: { state: "sent", source: "manual", at: "2026-12-11T10:00:00.000Z", asks: 1, detail: "" }, blocked: "" }, { order: "no id" }],
    upcoming: [{ order: "#1002", customer: "Ravi", product: "Bell", due: "2026-12-17T10:00:00.000Z" }],
    batches: [{ batchId: "b1", source: "auto", at: "2026-12-11T10:00:00.000Z", tally: { total: 2, received: 0, read: 1, sent: 1, queued: 0, failed: 0, skipped: 0 }, people: [{ order: "#1", customer: "A", phone: "+91", product: "P", state: "read", at: "2026-12-11T10:00:00.000Z", detail: "" }] }],
  }));
  const result = await read.api.reviews("t", 30);
  assert.equal(read.calls[0]?.url, `${BASE}/api/m/reviews?days=30`);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.ask?.state, "sent");
  assert.deepEqual(result.cfg, { autoEnabled: true, autoSince: "2026-12-01T00:00:00.000Z", delayDays: 7, sendFromHour: 10, sendToHour: 19, dailyCap: 150, hasReviewLink: true });
  assert.deepEqual(result.queue, { waiting: 2, next: "2026-12-16T11:00:00.000Z", last: null });
  assert.equal(result.batches[0]?.tally.read, 1);
  assert.equal(result.upcoming.length, 1);
  const all = apiWith(() => json(200, { ok: true, rows: [], upcoming: [], batches: [], queue: {}, cfg: {} }));
  await all.api.reviews("t", null);
  assert.equal(all.calls[0]?.url, `${BASE}/api/m/reviews?days=all`);
  const stop = apiWith(() => json(200, { ok: true, message: "Stopped: 2 messages that had not been sent yet were cancelled." }));
  assert.deepEqual(await stop.api.reviewsStop("t"), { ok: true, message: "Stopped: 2 messages that had not been sent yet were cancelled." });
  assert.deepEqual(JSON.parse(String(stop.calls[0]?.init.body)), { intent: "stopQueue" });
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.reviews("t", 30), { ok: false, reason: "unauthorized" });
});

test("the push status is read with the phone token", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, enabled: true }));
  assert.deepEqual(await api.push("wzm_x"), { ok: true, enabled: true });
  assert.equal(calls[0]?.url, `${BASE}/api/m/push`);
  assert.equal(calls[0]?.init.method, "GET");
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_x");
});

test("turning push on sends the address, turning it off sends null", async () => {
  const { api, calls } = apiWith((call) => json(200, { ok: true, enabled: JSON.parse(String(call.init.body)).token !== null }));
  assert.deepEqual(await api.pushSet("wzm_x", "ExponentPushToken[abc12345]"), { ok: true, enabled: true });
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { token: "ExponentPushToken[abc12345]" });
  assert.deepEqual(await api.pushSet("wzm_x", null), { ok: true, enabled: false });
  assert.deepEqual(JSON.parse(String(calls[1]?.init.body)), { token: null });
});

test("push calls tell signed-out, rate-limited, refused and offline apart", async () => {
  assert.deepEqual((await apiWith(() => json(401, { ok: false })).api.push("wzm_x")), { ok: false, reason: "unauthorized" });
  assert.equal((await apiWith(() => json(429, { ok: false }, { "retry-after": "7" })).api.pushSet("wzm_x", null)).ok, false);
  assert.deepEqual(await apiWith(() => json(400, { ok: false })).api.pushSet("wzm_x", "bad"), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => json(200, { ok: true })).api.push("wzm_x"), { ok: false, reason: "server" }); // no "enabled" in the answer
  const offline = createApi({ baseUrl: BASE, fetchFn: (async () => { throw new Error("down"); }) as typeof fetch, timeoutMs: 50, retryAfterMs: [1, 1] });
  assert.deepEqual(await offline.push("wzm_x"), { ok: false, reason: "network" });
});

const PROFILE_BODY = {
  ok: true,
  profile: {
    contact: { waId: "91", name: "Asha", phone: "91", since: "2026-12-01T00:00:00.000Z", status: "open", tags: ["vip"] },
    interest: { journey: "comparing", interests: ["ganesha"], budgetMax: 3000, notInterestedIn: ["lota"], mood: ["frustrated"], frustrations: 1 },
    needs: [{ key: "size", value: "6 inch", status: "confirmed" }],
    questions: [{ topic: "delivery", stage: "requested" }],
    cart: { lines: [{ title: "Diya", variant: "", qty: 2, price: "999", currency: "INR" }], total: "1998 INR" },
    orders: { status: "ok", orders: [{ number: "#1042", placed: "2026-12-10", fulfillment: "fulfilled", payment: "paid", cancelled: false, items: ["Diya x2"], total: "1998 INR", tracking: "AB123" }] },
  },
};

test("the customer profile is read from its own address and every part is checked", async () => {
  const { api, calls } = apiWith(() => json(200, PROFILE_BODY));
  const result = await api.shopper("wzm_x", "a/b?c");
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/a%2Fb%3Fc/profile`);
  assert.equal(calls[0]?.init.method, "GET");
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.profile.contact.name, "Asha");
  assert.deepEqual(result.profile.interest.interests, ["ganesha"]);
  assert.equal(result.profile.interest.budgetMax, 3000);
  assert.equal(result.profile.cart.lines[0]?.qty, 2);
  assert.equal(result.profile.orders.orders[0]?.tracking, "AB123");
});

test("a profile with missing or wrong-typed parts still opens, with harmless defaults", async () => {
  const result = await apiWith(() => json(200, { ok: true, profile: { contact: { waId: "91" }, interest: { budgetMax: "lots" }, orders: { status: "weird", orders: [{ number: 5 }] } } })).api.shopper("t", "91");
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.profile.contact.name, "+91");
  assert.equal(result.profile.interest.budgetMax, null);
  assert.deepEqual(result.profile.cart, { lines: [], total: "" });
  assert.equal(result.profile.orders.status, "unavailable");
  assert.deepEqual(result.profile.orders.orders, []);
});

test("the profile reports a missing chat, a signed out phone and a server fault", async () => {
  assert.deepEqual(await apiWith(() => json(404, { ok: false })).api.shopper("t", "1"), { ok: false, reason: "not_found" });
  assert.deepEqual(await apiWith(() => json(401, {})).api.shopper("t", "1"), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => json(500, {})).api.shopper("t", "1"), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => json(200, { ok: true })).api.shopper("t", "1"), { ok: false, reason: "server" });
});

test("the release check asks the server which build is newest and keeps only well-formed entries", async () => {
  const good = { version: "1.2.0", notes: "Faster chats", sizeBytes: 78506713 };
  const { api, calls } = apiWith(() => json(200, { ok: true, release: { android: good, ios: { version: "latest", notes: "x" } } }));
  const result = await api.release("wzm_x");
  assert.deepEqual(result, { ok: true, release: { android: good, ios: null } });
  assert.equal(calls[0]?.url, `${BASE}/api/m/app-release`);
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_x");
});

test("a release entry with a missing or odd size and notes is still usable, and one with no version is dropped", async () => {
  const { api } = apiWith(() => json(200, { ok: true, release: { android: { version: "1.2.0", sizeBytes: -5, notes: 7 }, ios: { notes: "x" } } }));
  assert.deepEqual(await api.release("t"), { ok: true, release: { android: { version: "1.2.0", notes: "", sizeBytes: null }, ios: null } });
});

test("the download target is the server's own download page with the phone's token, never a third party", () => {
  const { api } = apiWith(() => json(200, {}));
  const target = api.downloadTarget("wzm_x");
  assert.equal(target.url, `${BASE}/api/m/app-download`);
  assert.equal(target.headers.Authorization, "Bearer wzm_x");
});

test("a server without the release page yet means no news, not an error", async () => {
  const { api } = apiWith(() => json(404, { error: "not found" }));
  assert.deepEqual(await api.release("wzm_x"), { ok: true, release: { android: null, ios: null } });
});

test("the release check reports a signed-out phone, an offline phone and a broken server", async () => {
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.release("t"), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => json(500, {})).api.release("t"), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => json(200, { ok: true })).api.release("t"), { ok: false, reason: "server" });
  const offline = apiWith(() => { throw new TypeError("network"); });
  assert.deepEqual(await offline.api.release("t"), { ok: false, reason: "network" });
});

const SIGNED = "/media/ck1abc?e=1766000000&s=" + "a".repeat(64);

test("a message with a customer's photo or file carries its details, and a damaged one is just a plain message", async () => {
  const contact = { waId: "1", name: "Asha", aiMode: "ai", status: "open", archived: false, pinned: false, blocked: false, optedOut: false, tags: [], notes: "", reason: "", since: "2026-12-01T00:00:00.000Z", phone: "1" };
  const media = { id: "m1", kind: "image", mime: "image/jpeg", name: null, size: 1234, url: SIGNED };
  const row = (id: string, m?: unknown) => ({ id, role: "user", body: "[Customer sent an image]", status: "sent", source: "customer", createdAt: "2026-12-15T10:00:00.000Z", cards: [], ...(m === undefined ? {} : { media: m }) });
  const body = { ok: true, contact, messages: [row("a", media), row("b", { ...media, id: 5 }), row("c", { ...media, kind: "sticker" }), row("d", { ...media, size: 0, note: "too_large", url: "" }), row("e"), row("f", "oops")] };
  const result = await apiWith(() => json(200, body)).api.chat("t", "1");
  assert.ok(result.ok);
  if (!result.ok) return;
  const byId = (id: string) => result.messages.find((m) => m.id === id);
  assert.deepEqual(byId("a")?.media, media);
  for (const id of ["b", "c", "e", "f"]) assert.equal(byId(id)?.media, undefined, id);
  assert.equal(byId("d")?.media?.note, "too_large");
  assert.equal(result.messages.length, 6); // a damaged file never drops the message itself
});

test("a file link is only ever opened on this server", () => {
  const { api } = apiWith(() => json(200, {}));
  assert.equal(api.mediaUrl(SIGNED), `${BASE}${SIGNED}`);
  assert.equal(api.mediaUrl("/media/ck1abc"), `${BASE}/media/ck1abc`);
  for (const bad of ["", "https://evil.example/x.png", "//evil.example/media/x", "/api/m/unlink", "/media/../api/m/unlink", "/media/a/b", "data:image/png;base64,AAAA", "/media/x?e=1&s=zz"]) assert.equal(api.mediaUrl(bad), "", bad);
});

test("a longer list is asked for by size, and a server that does not send numbers leaves them empty", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, filter: "all", q: "", total: 1, totalUnread: 0, chats: [{ ...SUMMARY, phone: undefined }] }));
  const result = await api.chats("t", "all", "", 300);
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats?f=all&q=&n=300`);
  assert.ok(result.ok);
  if (result.ok) assert.equal(result.chats[0]?.phone, "");
});

test("the chats left out of auto-resume are read tidily, and a server that does not know them is told apart from an empty list", async () => {
  const read = async (resumeExcept: unknown) => {
    const r = await apiWith(() => json(200, { ok: true, version: 1, storeName: "", cfg: { assistantName: "Maya" }, versions: [], resumeExcept })).api.assistant("t");
    assert.ok(r.ok);
    return r.ok ? r.resumeExcept : undefined;
  };
  assert.deepEqual(await read([{ waId: "919876543210", name: "Asha", phone: "919876543210" }, { name: "no id" }, "junk", { waId: "5" }]),
    [{ waId: "919876543210", name: "Asha", phone: "919876543210" }, { waId: "5", name: "+5", phone: "" }]);
  assert.deepEqual(await read([]), []);
  assert.equal(await read(undefined), null);
  assert.equal(await read("junk"), null);
});

test("the chat list carries the real total, and an older server without one falls back to the rows it sent", async () => {
  const row = (id: string) => ({ waId: id, name: "A", preview: "", unread: 0, pinned: false, aiMode: "ai", status: "open", at: null, tags: [] });
  const withTotal = await apiWith(() => json(200, { ok: true, filter: "all", q: "", total: 250, totalUnread: 0, chats: [row("1"), row("2")] })).api.chats("t", "all", "");
  assert.ok(withTotal.ok);
  if (withTotal.ok) assert.equal(withTotal.total, 250);
  const older = await apiWith(() => json(200, { ok: true, filter: "all", q: "", totalUnread: 0, chats: [row("1"), row("2")] })).api.chats("t", "all", "");
  assert.ok(older.ok);
  if (older.ok) assert.equal(older.total, 2);
  const damaged = await apiWith(() => json(200, { ok: true, filter: "all", q: "", total: "many", totalUnread: 0, chats: [row("1")] })).api.chats("t", "all", "");
  assert.ok(damaged.ok);
  if (damaged.ok) assert.equal(damaged.total, 1);
});

// ---- translating a customer's message ----------------------------------------------------------------------------

test("translating sends the text with the phone's token and returns the English text and detected language", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, text: "How much is the idol", from: "kn" }));
  const result = await api.translate("wzm_tok", "ತಿಮ್ಮಪ್ಪನ ವಿಗ್ರಹ ಎಷ್ಟು");
  assert.deepEqual(result, { ok: true, text: "How much is the idol", from: "kn" });
  assert.equal(calls[0]?.url, `${BASE}/api/m/translate`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_tok");
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { text: "ತಿಮ್ಮಪ್ಪನ ವಿಗ್ರಹ ಎಷ್ಟು" });
});

test("a translation that failed says why", async () => {
  const reason = async (status: number, body: unknown, headers: Record<string, string> = {}) => apiWith(() => json(status, body, headers)).api.translate("t", "ನಮಸ್ಕಾರ");
  assert.deepEqual(await reason(401, { ok: false }), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await reason(429, { ok: false }, { "retry-after": "30" }), { ok: false, reason: "rate_limited", retryAfterSec: 30 });
  assert.deepEqual(await reason(400, { ok: false, error: "too_long" }), { ok: false, reason: "too_long" });
  assert.deepEqual(await reason(502, { ok: false, error: "translation_unavailable" }), { ok: false, reason: "unavailable" });
  assert.deepEqual(await reason(500, { ok: false }), { ok: false, reason: "server" });
  assert.deepEqual(await reason(400, { ok: false, error: "bad_request" }), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("Network request failed"); }).api.translate("t", "ನಮಸ್ಕಾರ"), { ok: false, reason: "network" });
});

test("a garbled or empty translation answer is a server problem, not a blank translation", async () => {
  for (const body of [{ ok: true }, { ok: true, text: "", from: "kn" }, { ok: true, text: 5, from: "kn" }, { ok: false }]) {
    assert.deepEqual(await apiWith(() => json(200, body)).api.translate("t", "ನಮಸ್ಕಾರ"), { ok: false, reason: "server" }, JSON.stringify(body));
  }
  assert.deepEqual(await apiWith(() => json(200, { ok: true, text: "Hi" })).api.translate("t", "ನಮಸ್ಕಾರ"), { ok: true, text: "Hi", from: "" });
});

// ---- the AI's suggested reply ---------------------------------------------------------------------------------------

test("asking for a suggestion posts to the chat's suggest address, waits longer than a normal request, and returns the drafted reply", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, suggestion: "Yes, it is in stock. 😊" }));
  const result = await api.suggest("wzm_tok", "919876543210");
  assert.deepEqual(result, { ok: true, kind: "reply", text: "Yes, it is in stock. 😊" });
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/919876543210/suggest`);
  assert.equal(calls[0]?.init.method, "POST");
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_tok");
});

test("ready-made follow-ups come back as a short list, and anything malformed in them is dropped", async () => {
  const body = { ok: true, options: [{ label: "Cart reminder", text: "Your cart is waiting" }, { label: "", text: "no label" }, { label: "no text" }, 7, { label: "Offer checkout", text: "Shall I send the link?" }] };
  assert.deepEqual(await apiWith(() => json(200, body)).api.suggest("t", "1"), {
    ok: true, kind: "options", options: [{ label: "Cart reminder", text: "Your cart is waiting" }, { label: "Offer checkout", text: "Shall I send the link?" }],
  });
  assert.deepEqual(await apiWith(() => json(200, { ok: true, options: [] })).api.suggest("t", "1"), { ok: false, reason: "server" });
});

test("a suggestion that could not be made says why", async () => {
  const reason = async (status: number, body: unknown, headers: Record<string, string> = {}) => apiWith(() => json(status, body, headers)).api.suggest("t", "1");
  assert.deepEqual(await reason(401, { ok: false }), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await reason(404, { ok: false, error: "not_found" }), { ok: false, reason: "not_found" });
  assert.deepEqual(await reason(422, { ok: false, error: "nothing_to_answer" }), { ok: false, reason: "nothing_to_answer" });
  assert.deepEqual(await reason(502, { ok: false, error: "suggestion_unavailable" }), { ok: false, reason: "unavailable" });
  assert.deepEqual(await reason(504, { ok: false, error: "too_slow" }), { ok: false, reason: "too_slow" });
  assert.deepEqual(await reason(429, { ok: false, error: "busy" }), { ok: false, reason: "busy" });
  assert.deepEqual(await reason(429, { ok: false, error: "rate_limited" }, { "retry-after": "20" }), { ok: false, reason: "rate_limited", retryAfterSec: 20 });
  assert.deepEqual(await reason(500, { ok: false }), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("Network request failed"); }).api.suggest("t", "1"), { ok: false, reason: "network" });
});

test("a garbled or empty suggestion answer is a server problem, not a blank draft", async () => {
  for (const body of [{ ok: true }, { ok: true, suggestion: "" }, { ok: true, suggestion: 5 }, { ok: false }]) {
    assert.deepEqual(await apiWith(() => json(200, body)).api.suggest("t", "1"), { ok: false, reason: "server" }, JSON.stringify(body));
  }
});

test("a chat id with odd characters is safely escaped in the address", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, suggestion: "ok" }));
  await api.suggest("t", "1234@lid+5");
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/1234%40lid%2B5/suggest`);
});

// ---- Today and Activity ---------------------------------------------------------------------------------------------------

test("the Today tab sends where this phone's day began, and no other tab does", async () => {
  const seen: string[] = [];
  const fixed = new Date(2026, 11, 24, 15, 30);
  const mk = () => createApi({ baseUrl: BASE, now: () => fixed, timeoutMs: 1000, fetchFn: (async (url: string | URL | Request) => { seen.push(String(url)); return json(200, { ok: true, filter: "today", q: "", total: 0, totalUnread: 0, chats: [] }); }) as typeof fetch });
  await mk().chats("wzm_x", "today", "");
  await mk().chats("wzm_x", "all", "");
  assert.equal(seen[0], `${BASE}/api/m/chats?f=today&q=&since=${encodeURIComponent(new Date(2026, 11, 24).toISOString())}`);
  assert.equal(seen[1], `${BASE}/api/m/chats?f=all&q=`);
});

test("an Activity page is asked for by kind and marker with the token in the header, and its rows are read safely", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, kind: "order_shipped", next: "2026-12-20T09:00:00.000Z|abc", items: [
    { id: "1", kind: "order_shipped", title: "Shipping update", order: "TB-1", to: "919800000001", status: "SENT", detail: "", at: "2026-12-24T06:00:00.000Z" },
    { id: "review:2", kind: "review", title: "Review request", order: "TB-2", to: "919800000002", status: "SENT", detail: "Delivered", at: "2026-12-23T06:00:00.000Z" },
    { nonsense: true }, "text", null,
  ] }));
  const result = await api.activity("wzm_secret", "order_shipped", "2026-12-21T09:00:00.000Z|xyz");
  assert.equal(calls[0]?.url, `${BASE}/api/m/activity?kind=order_shipped&limit=30&before=${encodeURIComponent("2026-12-21T09:00:00.000Z|xyz")}`);
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, "Bearer wzm_secret");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.items.map((i) => i.id), ["1", "review:2"]);
    assert.equal(result.next, "2026-12-20T09:00:00.000Z|abc");
    assert.equal(result.kind, "order_shipped");
  }
});

test("the first Activity page has no marker, and a last page has no next", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, kind: "all", next: null, items: [] }));
  const result = await api.activity("wzm_x", "all", null);
  assert.equal(calls[0]?.url, `${BASE}/api/m/activity?kind=all&limit=30`);
  assert.deepEqual(result, { ok: true, kind: "all", items: [], next: null });
});

test("Activity failures are told apart: signed out, no connection, and a server problem or an answer that is not Activity", async () => {
  assert.deepEqual(await apiWith(() => json(401, { ok: false })).api.activity("wzm_x", "all", null), { ok: false, reason: "unauthorized" });
  assert.deepEqual(await apiWith(() => { throw new TypeError("offline"); }).api.activity("wzm_x", "all", null), { ok: false, reason: "network" });
  assert.deepEqual(await apiWith(() => json(500, { ok: false })).api.activity("wzm_x", "all", null), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => json(200, { ok: true })).api.activity("wzm_x", "all", null), { ok: false, reason: "server" });
  assert.deepEqual(await apiWith(() => new Response("<html>", { status: 200 })).api.activity("wzm_x", "all", null), { ok: false, reason: "server" });
});

// ---- a copied picture -------------------------------------------------------------------------------------------------

test("a picture is posted to the chat's picture address, and a refusal is shown in the server's words", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true }));
  assert.deepEqual(await api.sendPicture("wzm_tok", "919876543210", { image: "QUJD", caption: "look", requestId: "r1" }), { ok: true });
  assert.equal(calls[0]?.url, `${BASE}/api/m/chats/919876543210/picture`);
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { image: "QUJD", caption: "look", requestId: "r1" });
  const picture = { image: "QUJD", caption: "", requestId: "r2" };
  assert.deepEqual(await apiWith(() => json(422, { ok: false, error: "WhatsApp is not connected." })).api.sendPicture("t", "1", picture), { ok: false, reason: "refused", message: "WhatsApp is not connected." });
  assert.deepEqual(await apiWith(() => { throw new TypeError("Network request failed"); }).api.sendPicture("t", "1", picture), { ok: false, reason: "network" });
});

// ---- three ideas for an automatic message ----------------------------------------------------------------------------

test("asking for message ideas posts the kind, the wording in the box and what was already shown", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, ideas: [{ style: "Short and warm", text: "Hi {{name}}!" }, { style: "", text: "Hello" }, { style: "Broken" }, 5] }));
  const result = await api.templateIdeas("wzm_tok", { kind: "cart", current: "Now", avoid: ["Old"] });
  assert.equal(calls[0]?.url, `${BASE}/api/m/template-suggest`);
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { kind: "cart", current: "Now", avoid: ["Old"] });
  assert.deepEqual(result, { ok: true, ideas: [{ style: "Short and warm", text: "Hi {{name}}!" }, { style: "Idea", text: "Hello" }] });
});

test("message ideas that could not be made say why, and an empty answer is not shown as ideas", async () => {
  const reason = async (status: number, body: unknown, headers: Record<string, string> = {}) => {
    const r = await apiWith(() => json(status, body, headers)).api.templateIdeas("t", { kind: "welcome", current: "", avoid: [] });
    return r.ok ? "ok" : r.reason;
  };
  assert.equal(await reason(401, {}), "unauthorized");
  assert.equal(await reason(404, {}), "not_found");
  assert.equal(await reason(429, { ok: false, error: "busy" }), "busy");
  assert.equal(await reason(429, { ok: false, error: "rate_limited" }, { "retry-after": "30" }), "rate_limited");
  assert.equal(await reason(502, { ok: false }), "unavailable");
  assert.equal(await reason(504, { ok: false }), "too_slow");
  assert.equal(await reason(200, { ok: true, ideas: [] }), "server");
  assert.equal(await reason(500, {}), "server");
});

test("the previews' samples come from the server, and an older server without them is fine", async () => {
  const base = { ok: true, rules: [], audience: {}, chat: {}, logs: [] };
  const withSamples = await apiWith(() => json(200, { ...base, samples: { order: { items: "Clay Mug", bad: 5 }, cart: null } })).api.automations("t");
  assert.ok(withSamples.ok);
  assert.deepEqual(withSamples.samples, { order: { items: "Clay Mug" }, cart: {}, welcome: {}, details: {} });
  const older = await apiWith(() => json(200, base)).api.automations("t");
  assert.ok(older.ok);
  assert.deepEqual(older.samples, { order: {}, cart: {}, welcome: {}, details: {} });
});

test("a whole chat is translated in one request, and each answer keeps its place", async () => {
  const { api, calls } = apiWith(() => json(200, { ok: true, results: [{ text: "Hello", from: "ta" }, null, { text: 7 }] }));
  assert.deepEqual(await api.translateMany("wzm_tok", ["வணக்கம்", "அ", "ஆ"]), { ok: true, results: [{ text: "Hello", from: "ta" }, null, null] });
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { texts: ["வணக்கம்", "அ", "ஆ"] });
  assert.deepEqual(await apiWith(() => json(502, { ok: false })).api.translateMany("t", ["அ"]), { ok: false, reason: "unavailable" });
  assert.deepEqual(await apiWith(() => json(200, { ok: true, results: [] })).api.translateMany("t", ["அ"]), { ok: false, reason: "server" }, "an answer that does not match the question is not used");
});

// ---- a shaky connection or a server that is just restarting ---------------------------------------------------------

test("a page that does not load is asked for again by itself, up to three times", async () => {
  let n = 0;
  const good = { ok: true, shop: "s.myshopify.com", deviceName: "My phone" };
  const dropped = apiWith(() => { if (++n < 3) throw new TypeError("Network request failed"); return json(200, good); });
  assert.equal((await dropped.api.ping("t")).ok, true);
  assert.equal(dropped.calls.length, 3);
  for (const status of [502, 503, 504]) {
    n = 0;
    const restarting = apiWith(() => (++n < 2 ? new Response("Bad gateway", { status }) : json(200, good)));
    assert.equal((await restarting.api.ping("t")).ok, true, String(status));
  }
  const down = apiWith(() => { throw new TypeError("offline"); });
  assert.deepEqual(await down.api.ping("t"), { ok: false, reason: "network" });
  assert.equal(down.calls.length, 3);
});

test("anything that sends or changes something is never repeated by itself", async () => {
  const down = apiWith(() => { throw new TypeError("Network request failed"); });
  await down.api.act("t", "919800000001", { type: "send", text: "Hello", requestId: "r1" });
  await down.api.orderAction("t", "send_confirmation", "gid://shopify/Order/1");
  assert.equal(down.calls.length, 2);
  const busy = apiWith(() => new Response("Bad gateway", { status: 502 }));
  await busy.api.act("t", "919800000001", { type: "send", text: "Hello", requestId: "r1" });
  assert.equal(busy.calls.length, 1);
});

test("a clear answer is not asked for again, and neither is the regular check for new messages", async () => {
  for (const status of [401, 404, 429, 500]) {
    const { api, calls } = apiWith(() => json(status, { ok: false }));
    await api.home("t");
    assert.equal(calls.length, 1, String(status));
  }
  const pulse = apiWith(() => { throw new TypeError("offline"); });
  await pulse.api.pulse("t");
  assert.equal(pulse.calls.length, 1);
});

test("a server that hangs is not waited for three times over", async () => {
  const hang = apiWith((call) => new Promise<Response>((_, reject) => call.init.signal?.addEventListener("abort", () => reject(new Error("aborted")))), { timeoutMs: 30 });
  assert.deepEqual(await hang.api.ping("t"), { ok: false, reason: "network" });
  assert.equal(hang.calls.length, 1);
});
