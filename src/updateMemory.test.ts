import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryFor, type UpdateMemory } from "./updateMemory";

const blank = (): UpdateMemory => ({ token: "", release: null, dismissed: [], lastCheck: 0 });

test("the same phone keeps what the app already learned when Home is opened again", () => {
  const memory = blank();
  const first = memoryFor("wzm_a", memory);
  first.release = { version: "1.2.0", url: "https://expo.dev/builds/a", notes: "" };
  first.dismissed = ["download:1.2.0"];
  first.lastCheck = 1234;
  const again = memoryFor("wzm_a", memory);
  assert.equal(again.release?.version, "1.2.0");
  assert.deepEqual(again.dismissed, ["download:1.2.0"]);
  assert.equal(again.lastCheck, 1234);
});

test("a different phone link (after unlinking) starts from nothing", () => {
  const memory = blank();
  const first = memoryFor("wzm_a", memory);
  first.release = { version: "1.2.0", url: "https://expo.dev/builds/a", notes: "" };
  first.dismissed = ["restart"];
  first.lastCheck = 99;
  const other = memoryFor("wzm_b", memory);
  assert.equal(other.release, null);
  assert.deepEqual(other.dismissed, []);
  assert.equal(other.lastCheck, 0);
  assert.equal(other.token, "wzm_b");
});
