import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITY_FILTERS, activityEmpty, activityStatus, canOpenChat, mergeActivity } from "./activityFormat";

test("the Activity tabs are All, then each kind of message, then Failed, in that order", () => {
  assert.deepEqual(ACTIVITY_FILTERS.map((f) => f.key), ["all", "order_confirmation", "order_shipped", "abandoned_cart", "review", "failed"]);
  assert.deepEqual(ACTIVITY_FILTERS.map((f) => f.label), ["All", "Orders", "Shipping", "Cart reminders", "Reviews", "Failed"]);
});

test("a row's status reads in plain words, and a tick word is not shown twice", () => {
  assert.deepEqual(activityStatus("SENT", ""), { label: "Sent", tone: "ok", note: "" });
  assert.deepEqual(activityStatus("SENT", "Delivered"), { label: "Delivered", tone: "ok", note: "" });
  assert.deepEqual(activityStatus("SENT", "Read"), { label: "Read", tone: "ok", note: "" });
  assert.deepEqual(activityStatus("QUEUED", ""), { label: "Waiting", tone: "warn", note: "" });
  assert.deepEqual(activityStatus("FAILED", "not on WhatsApp"), { label: "Failed", tone: "bad", note: "not on WhatsApp" });
  assert.deepEqual(activityStatus("SKIPPED", "outside the list"), { label: "Not sent", tone: "plain", note: "outside the list" });
  assert.deepEqual(activityStatus("SKIPPED", ""), { label: "Not sent", tone: "plain", note: "No reason was recorded." });
  assert.deepEqual(activityStatus("SENT", "Read", "The order was shipped."), { label: "Read", tone: "ok", note: "The order was shipped." });
  assert.deepEqual(activityStatus("SENT", "", "You sent it from the Orders page."), { label: "Sent", tone: "ok", note: "You sent it from the Orders page." });
  assert.deepEqual(activityStatus("SENT", "sent from the queue"), { label: "Sent", tone: "ok", note: "sent from the queue" });
  assert.deepEqual(activityStatus("SOMETHING", ""), { label: "Something", tone: "warn", note: "" });
  assert.deepEqual(activityStatus("", ""), { label: "Unknown", tone: "warn", note: "" });
});

test("a card opens its chat only when it has a real phone number", () => {
  assert.equal(canOpenChat("919800000001"), true);
  for (const bad of ["", "   ", "abc", "+919800000001", "12345", "9198 0000 0001", "1".repeat(21)]) assert.equal(canOpenChat(bad), false, bad);
});

test("each tab says what an empty list means", () => {
  assert.equal(activityEmpty("all"), "Nothing sent yet.");
  assert.equal(activityEmpty("order_shipped"), "No shipping updates sent yet.");
  assert.equal(activityEmpty("order_confirmation"), "No order confirmations sent yet.");
  assert.equal(activityEmpty("abandoned_cart"), "No cart reminders sent yet.");
  assert.equal(activityEmpty("review"), "No review requests sent yet.");
  assert.equal(activityEmpty("failed"), "Nothing has failed.");
  assert.equal(activityEmpty("unknown"), "Nothing sent yet.");
});

// Rows are named by their time: r9 is the newest, r1 the oldest.
const row = (n: number) => ({ id: `r${n}`, at: new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString() });
const rowsFrom = (hi: number, lo: number) => Array.from({ length: hi - lo + 1 }, (_, i) => row(hi - i));
const ids = (page: { items: { id: string }[] }) => page.items.map((i) => i.id);

test("refreshing the top of a long list keeps the older rows already loaded below it", () => {
  const cached = { items: rowsFrom(8, 1), next: "after-r1" };
  const fresh = { items: [row(10), row(9), ...rowsFrom(8, 6)], next: "after-r6" };
  const merged = mergeActivity(fresh, cached);
  assert.deepEqual(ids(merged), ["r10", "r9", "r8", "r7", "r6", "r5", "r4", "r3", "r2", "r1"]);
  assert.equal(merged.next, "after-r1", "the way to the even older rows is the one the cached list had");
});

test("a refreshed list is used as it is when there is nothing older to keep", () => {
  const fresh = { items: rowsFrom(5, 3), next: "after-r3" };
  assert.deepEqual(mergeActivity(fresh, null), fresh);
  assert.deepEqual(mergeActivity({ items: rowsFrom(5, 1), next: null }, { items: rowsFrom(8, 1), next: null }), { items: rowsFrom(5, 1), next: null }, "the fresh list is complete");
  assert.deepEqual(mergeActivity({ items: [], next: null }, { items: rowsFrom(3, 1), next: null }), { items: [], next: null }, "everything is gone");
  const shorter = { items: rowsFrom(9, 8), next: "after-r8" }; // everything the cached list had is already inside the fresh page
  assert.deepEqual(mergeActivity({ items: rowsFrom(9, 5), next: "after-r5" }, shorter), { items: rowsFrom(9, 5), next: "after-r5" });
});

test("a row is never listed twice when the pages overlap", () => {
  const merged = mergeActivity({ items: rowsFrom(9, 5), next: "after-r5" }, { items: rowsFrom(7, 1), next: "after-r1" });
  assert.deepEqual(ids(merged), ["r9", "r8", "r7", "r6", "r5", "r4", "r3", "r2", "r1"]);
});
