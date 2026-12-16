import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChatContact } from "./api";
import { actionNotice, canSend, menuFor, MAX_REPLY_CHARS } from "./chatActions";

const contact = (over: Partial<ChatContact> = {}): ChatContact => ({
  waId: "1", name: "Asha", aiMode: "ai", status: "open", archived: false, pinned: false, blocked: false, optedOut: false,
  tags: [], notes: "", reason: "", since: "", phone: "", unread: 0, ...over,
});
const labels = (c: ChatContact) => menuFor(c).map((m) => m.label);

test("the menu offers the opposite of each chat's current state", () => {
  assert.ok(labels(contact()).includes("Pin chat"));
  assert.ok(labels(contact({ pinned: true })).includes("Unpin chat"));
  assert.ok(labels(contact()).includes("Archive"));
  assert.ok(labels(contact({ archived: true })).includes("Unarchive"));
  assert.ok(labels(contact()).includes("Mark as resolved"));
  assert.ok(labels(contact({ status: "resolved" })).includes("Reopen"));
  assert.ok(labels(contact()).includes("Block this customer"));
  assert.ok(labels(contact({ blocked: true })).includes("Unblock"));
  assert.ok(!labels(contact()).includes("Reopen"));
});

test("pin, archive and block say exactly what they should end up as, so sending one twice cannot flip it back", () => {
  const find = (c: ChatContact, label: string) => menuFor(c).find((m) => m.label === label)?.action;
  assert.deepEqual(find(contact(), "Pin chat"), { type: "pin", value: true });
  assert.deepEqual(find(contact({ pinned: true }), "Unpin chat"), { type: "pin", value: false });
  assert.deepEqual(find(contact(), "Archive"), { type: "archive", value: true });
  assert.deepEqual(find(contact({ archived: true }), "Unarchive"), { type: "archive", value: false });
  assert.deepEqual(find(contact(), "Block this customer"), { type: "block", value: true });
  assert.deepEqual(find(contact({ blocked: true }), "Unblock"), { type: "block", value: false });
});

test("who answers can be switched to AI, paused or you, and the current one is marked", () => {
  const modes = menuFor(contact({ aiMode: "paused" })).filter((m) => m.action.type === "mode");
  assert.deepEqual(modes.map((m) => (m.action as { mode: string }).mode), ["ai", "paused", "human"]);
  assert.deepEqual(modes.map((m) => m.selected === true), [false, true, false]);
});

test("blocking asks for confirmation first, and nothing else does", () => {
  const items = menuFor(contact());
  assert.ok(items.find((m) => m.label === "Block this customer")?.confirm);
  assert.deepEqual(items.filter((m) => m.confirm).map((m) => m.label), ["Block this customer"]);
});

test("a reply can be sent when it has text, is not too long, nothing is sending and the customer is not blocked", () => {
  assert.equal(canSend("Hello", contact(), false), true);
  assert.equal(canSend("   ", contact(), false), false);
  assert.equal(canSend("x".repeat(MAX_REPLY_CHARS + 1), contact(), false), false);
  assert.equal(canSend("x".repeat(MAX_REPLY_CHARS), contact(), false), true);
  assert.equal(canSend("Hello", contact(), true), false);
  assert.equal(canSend("Hello", contact({ blocked: true }), false), false);
  assert.equal(canSend("Hello", null, false), false);
});

test("each failed action gets plain words, and an unsure send warns not to send twice", () => {
  assert.equal(actionNotice({ ok: false, reason: "refused", message: "This contact is blocked. Unblock them first." }, "send"), "This contact is blocked. Unblock them first.");
  assert.match(actionNotice({ ok: false, reason: "network" }, "send"), /not be sent twice/i);
  assert.match(actionNotice({ ok: false, reason: "server" }, "send"), /not be sent twice/i); // a gateway error can hide a send that went through
  assert.match(actionNotice({ ok: false, reason: "network" }, "note"), /not be sent twice|saved twice/i);
  assert.match(actionNotice({ ok: false, reason: "network" }, "pin"), /internet/i);
  assert.match(actionNotice({ ok: false, reason: "rate_limited", retryAfterSec: 30 }, "send"), /30 seconds/);
  assert.match(actionNotice({ ok: false, reason: "rate_limited" }, "send"), /moment/i);
  assert.match(actionNotice({ ok: false, reason: "not_found" }, "pin"), /no longer exists/i);
  assert.match(actionNotice({ ok: false, reason: "server" }, "pin"), /problem/i);
  assert.match(actionNotice({ ok: false, reason: "unauthorized" }, "pin"), /signed out/i);
});

