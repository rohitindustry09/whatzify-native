import assert from "node:assert/strict";
import { test } from "node:test";
import { ORDER_TABS, autoLabel, autoTone, connectionHeadline, orderSendNotice, periodName, shortWhen, statusLabel, whyLines } from "./pageFormat";

test("the connection headline says what is happening and what to do", () => {
  assert.equal(connectionHeadline("CONNECTED", true, "919800000001").title, "You're live");
  assert.equal(connectionHeadline("CONNECTED", true, "919800000001").tone, "ok");
  assert.equal(connectionHeadline("RECONNECTING", true, null).tone, "warn");
  assert.match(connectionHeadline("WAITING_QR", false, null).text, /desktop/i); // scanning is done in Shopify admin, never on the phone
  const linked = connectionHeadline("IDLE", true, "919800000001");
  assert.equal(linked.title, "Disconnected");
  assert.match(linked.text, /\+919800000001/);
  assert.match(linked.text, /Reconnect/);
  assert.equal(connectionHeadline("IDLE", false, null).title, "Not connected");
  assert.equal(connectionHeadline("SOMETHING", false, null).title, "Not connected");
});

test("a status is a readable label", () => {
  assert.equal(statusLabel("CONNECTED"), "Connected");
  assert.equal(statusLabel("WAITING_QR"), "Waiting for QR scan");
  assert.equal(statusLabel("whatever"), "Not connected");
});

test("an automation's badge says sent, failed, or not sent", () => {
  assert.equal(autoLabel("Confirmation", null), "Confirmation: not sent");
  assert.equal(autoLabel("Shipping", { status: "SENT", detail: "" }), "Shipping: sent");
  assert.equal(autoTone(null), "plain");
  assert.equal(autoTone({ status: "SENT", detail: "" }), "ok");
  assert.equal(autoTone({ status: "FAILED", detail: "" }), "bad");
  assert.equal(autoTone({ status: "SKIPPED", detail: "" }), "warn");
});

test("the period names match the Shopify page", () => {
  assert.equal(periodName(1), "24 hours");
  assert.equal(periodName(7), "7 days");
  assert.equal(periodName(30), "30 days");
  assert.equal(periodName(null), "all time");
  assert.equal(periodName(90), "90 days");
});

test("a time is short, and a missing or broken one is a dash", () => {
  assert.equal(shortWhen(null), "never");
  assert.equal(shortWhen("not a date"), "never");
  assert.match(shortWhen("2026-12-15T09:00:00.000Z"), /\d/);
});

test("the notice after sending an order message is plain, and a repeat after an unclear failure says it is safe", () => {
  assert.equal(orderSendNotice({ ok: true, message: "Message sent." }), "Message sent.");
  assert.equal(orderSendNotice({ ok: false, reason: "refused", message: "Skipped: opted out." }), "Skipped: opted out.");
  assert.match(orderSendNotice({ ok: false, reason: "rate_limited" }), /Too many/);
  assert.match(orderSendNotice({ ok: false, reason: "network" }), /internet/i);
  assert.match(orderSendNotice({ ok: false, reason: "server" }), /problem/i);
  assert.match(orderSendNotice({ ok: false, reason: "unauthorized" }), /signed out/i);
});

import { saveNotice } from "./pageFormat";
test("the notice after saving is the server's sentence, or a plain reason", () => {
  assert.equal(saveNotice({ ok: true, message: "Saved as version 2." }), "Saved as version 2.");
  assert.equal(saveNotice({ ok: false, reason: "refused", message: "The assistant needs a name." }), "The assistant needs a name.");
  assert.match(saveNotice({ ok: false, reason: "rate_limited" }), /Too many/);
  assert.match(saveNotice({ ok: false, reason: "network" }), /internet/i);
  assert.match(saveNotice({ ok: false, reason: "unauthorized" }), /signed out/i);
  assert.match(saveNotice({ ok: false, reason: "server" }), /problem/i);
});

import { askFilters, askLabel, askTone, filterAsked, playgroundNotice, reviewLine, tallyLine } from "./pageFormat";
test("review ticks and counts read plainly", () => {
  assert.equal(askLabel("read"), "Read");
  assert.equal(askLabel("surprise"), "Not asked");
  assert.equal(askTone("failed"), "bad");
  assert.equal(askTone("read"), "ok");
  assert.equal(tallyLine({ total: 5, read: 3, received: 0, sent: 1, queued: 0, failed: 1, skipped: 0 }), "5 people · 3 read · 1 sent · 1 failed");
  assert.equal(tallyLine({ total: 1, read: 0, received: 0, sent: 0, queued: 1, failed: 0, skipped: 0 }), "1 person · 1 waiting");
});
test("a practice message that did not go through says why, in plain words", () => {
  assert.match(playgroundNotice({ ok: false, reason: "refused" }), /Type a message/);
  assert.match(playgroundNotice({ ok: false, reason: "rate_limited" }), /Too many/);
  assert.match(playgroundNotice({ ok: false, reason: "network" }), /took too long/);
  assert.match(playgroundNotice({ ok: false, reason: "unauthorized" }), /signed out/i);
  assert.match(playgroundNotice({ ok: false, reason: "server" }), /problem/i);
});

test("a delivered order says plainly what happened to its review message", () => {
  const at = "2026-12-20T09:30:00.000Z";
  const line = (state: string, source = "auto", asks = 1) => reviewLine({ state, source, at, asks });
  assert.equal(reviewLine(null), "Review message: not sent yet");
  assert.equal(line("none"), "Review message: not sent yet");
  assert.equal(line("queued"), "Review message: waiting to send · Automatic");
  assert.equal(line("sent"), `Review message: sent · ${shortWhen(at)} · Automatic`);
  assert.equal(line("received", "manual"), `Review message: delivered · ${shortWhen(at)} · Manual`);
  assert.equal(line("read"), `Review message: read · ${shortWhen(at)} · Automatic`);
  assert.equal(line("failed"), `Review message: failed to send · ${shortWhen(at)} · Automatic`);
  assert.equal(line("skipped"), `Review message: skipped · ${shortWhen(at)} · Automatic`);
  assert.equal(line("received", "auto", 2), `Review message: delivered · ${shortWhen(at)} · Automatic · asked 2 times`);
  assert.equal(reviewLine({ state: "sent", source: "auto", at: "", asks: 1 }), "Review message: sent · Automatic");
});

test("the review status tabs show only the states that have orders, each with its count", () => {
  const rows = [{ ask: null }, { ask: { state: "none" } }, { ask: { state: "received" } }, { ask: { state: "read" } }, { ask: { state: "received" } }, { ask: { state: "failed" } }];
  assert.deepEqual(askFilters(rows), [
    { key: "all", label: "All (6)" }, { key: "none", label: "Not asked (2)" }, { key: "received", label: "Delivered (2)" }, { key: "read", label: "Read (1)" }, { key: "failed", label: "Failed (1)" },
  ]);
  assert.deepEqual(askFilters([]), [{ key: "all", label: "All (0)" }]);
});

test("choosing a review status shows only those orders, and a status that has gone falls back to all", () => {
  const rows = [{ id: 1, ask: null }, { id: 2, ask: { state: "received" } }, { id: 3, ask: { state: "read" } }, { id: 4, ask: { state: "received" } }];
  assert.deepEqual(filterAsked(rows, "received").map((r) => r.id), [2, 4]);
  assert.deepEqual(filterAsked(rows, "none").map((r) => r.id), [1]);
  assert.deepEqual(filterAsked(rows, "all").map((r) => r.id), [1, 2, 3, 4]);
  assert.deepEqual(filterAsked(rows, "failed").map((r) => r.id), [1, 2, 3, 4], "no failed orders any more, so everything is shown");
});

test("the Orders tabs include delivered, returned and the ones that need a look", () => {
  assert.deepEqual(ORDER_TABS.map((t) => t.key).slice(0, 6), ["all", "pending", "shipped", "delivered", "returned", "attention"]);
});

test("the reasons under an order are shown in a fixed order, and an older server's missing ones are left out", () => {
  assert.deepEqual(whyLines(null), []);
  assert.deepEqual(whyLines({ status: "It has not shipped yet.", confirmation: "Sent 14 Dec.", shipping: "", review: "Not asked." }).map((l) => l.label), ["Status", "Confirmation", "Review"]);
});
