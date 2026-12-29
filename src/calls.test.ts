import assert from "node:assert/strict";
import { test } from "node:test";
import { callStampOf, newestFirst, parseCall, type ChatCall } from "./calls";

const call = (id: string, at: string): ChatCall => ({ id, incoming: true, video: false, missed: false, title: "Incoming voice call", detail: "45 s", at });

test("a call from the server is read, and one without a time or words is left out", () => {
  const good = call("c1", "2026-12-08T10:00:00.000Z");
  assert.deepEqual(parseCall(good), good);
  assert.deepEqual(parseCall({ ...good, missed: "yes", detail: 5 }), { ...good, detail: "" });
  for (const bad of [null, "x", {}, { ...good, id: "" }, { ...good, title: "" }, { ...good, at: "soon" }]) assert.equal(parseCall(bad), null);
});

test("the chat runs from the newest to the oldest, with calls in their place", () => {
  const messages = [{ id: "a", createdAt: "2026-12-08T10:00:00.000Z" }, { id: "b", createdAt: "2026-12-08T10:00:00.000Z" }, { id: "c", createdAt: "2026-12-08T10:10:00.000Z" }];
  const calls = [call("1", "2026-12-08T09:00:00.000Z"), call("2", "2026-12-08T10:05:00.000Z"), call("3", "2026-12-08T11:00:00.000Z")];
  assert.deepEqual(newestFirst(messages, calls).map((i) => i.key), ["call-3", "c", "call-2", "b", "a", "call-1"]);
  assert.deepEqual(newestFirst([], calls).length, 3);
  assert.deepEqual(newestFirst(messages, []).map((i) => i.key), ["c", "b", "a"]);
});

test("a call always shows its time, and its day when that is not today", () => {
  const now = new Date(2026, 11, 29, 15, 0);
  const today = callStampOf(new Date(2026, 11, 29, 9, 5).toISOString(), now), before = callStampOf(new Date(2026, 11, 8, 16, 32).toISOString(), now);
  assert.match(today, /9:05|09:05/);
  assert.match(before, /8/);
  assert.match(before, /4:32|16:32/);
  assert.equal(callStampOf("nonsense", now), "");
});
