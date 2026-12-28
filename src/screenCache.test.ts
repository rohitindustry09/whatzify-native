import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { closeCache, forgetAll, openCache, recall, remember, keepLast } from "./screenCache";

beforeEach(() => { openCache(); forgetAll(); });

test("returns nothing for a page that was never shown", () => {
  assert.equal(recall("home"), null);
});

test("returns what a page last showed", () => {
  remember("home", { open: 3 });
  assert.deepEqual(recall("home"), { open: 3 });
});

test("a newer value replaces the older one for the same page", () => {
  remember("home", { open: 3 });
  remember("home", { open: 5 });
  assert.deepEqual(recall("home"), { open: 5 });
});

test("forgetAll empties everything, as when the phone is unlinked", () => {
  remember("home", 1);
  remember("orders:all", 2);
  forgetAll();
  assert.equal(recall("home"), null);
  assert.equal(recall("orders:all"), null);
});

test("keeps only the newest entries so the memory cannot grow without end", () => {
  for (let i = 0; i < 60; i += 1) remember(`page:${i}`, i);
  assert.equal(recall("page:0"), null);
  assert.equal(recall("page:59"), 59);
});

test("writing a page again makes it the newest, so it is dropped last", () => {
  remember("a", 1);
  remember("b", 2);
  remember("a", 3); // a is now the newest
  for (let i = 0; i < 39; i += 1) remember(`filler:${i}`, i); // pushes the oldest (b) out first
  assert.equal(recall("b"), null);
  assert.equal(recall("a"), 3);
});

test("after unlinking, an answer that arrives late is not remembered", () => {
  remember("orders:all:7:", { rows: 1 });
  closeCache();
  assert.equal(recall("orders:all:7:"), null);
  remember("orders:all:7:", { rows: 9 }); // a request that was still in flight when the phone was unlinked
  assert.equal(recall("orders:all:7:"), null);
});

test("linking again makes remembering work again", () => {
  closeCache();
  openCache();
  remember("home", 1);
  assert.equal(recall("home"), 1);
});

test("a list that could not be read never replaces the last good one", () => {
  type List = { error: string | null; rows: number[] };
  const good: List = { error: null, rows: [1, 2] }, bad: List = { error: "Orders could not be loaded", rows: [] };
  assert.deepEqual(keepLast(bad, good), { value: good, old: true });
  assert.deepEqual(keepLast(good, bad), { value: good, old: false });
  assert.deepEqual(keepLast(bad, null), { value: bad, old: false });
  assert.deepEqual(keepLast(bad, bad), { value: bad, old: false });
});
