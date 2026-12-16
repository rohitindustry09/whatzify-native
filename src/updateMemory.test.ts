import assert from "node:assert/strict";
import { test } from "node:test";
import { liveMemory, memoryFor, requestUpdateCheck, subscribeUpdate, type UpdateMemory } from "./updateMemory";

const blank = (): UpdateMemory => ({ token: "", release: null, dismissed: [], lastCheck: 0, step: { phase: "idle" }, recheck: false });

test("the same phone keeps what the app already learned when Home is opened again", () => {
  const memory = blank();
  const first = memoryFor("wzm_a", memory);
  first.release = { version: "1.2.0", notes: "", sizeBytes: null };
  first.dismissed = ["download:1.2.0"];
  first.lastCheck = 1234;
  first.step = { phase: "downloading", version: "1.2.0", fraction: 0.5 };
  const again = memoryFor("wzm_a", memory);
  assert.equal(again.release?.version, "1.2.0");
  assert.deepEqual(again.dismissed, ["download:1.2.0"]);
  assert.equal(again.lastCheck, 1234);
  assert.equal(again.step.phase, "downloading");
});

test("a different phone link (after unlinking) starts from nothing", () => {
  const memory = blank();
  const first = memoryFor("wzm_a", memory);
  first.release = { version: "1.2.0", notes: "", sizeBytes: null };
  first.dismissed = ["restart"];
  first.lastCheck = 99;
  first.step = { phase: "ready", version: "1.2.0", uri: "file:///x.apk" };
  first.recheck = true;
  const other = memoryFor("wzm_b", memory);
  assert.equal(other.release, null);
  assert.deepEqual(other.dismissed, []);
  assert.equal(other.lastCheck, 0);
  assert.deepEqual(other.step, { phase: "idle" });
  assert.equal(other.recheck, false);
  assert.equal(other.token, "wzm_b");
});

test("a notification can ask for an immediate look, and every listener hears it", () => {
  const memory = blank();
  const heard: number[] = [];
  const stop = subscribeUpdate(() => heard.push(1));
  const stopSecond = subscribeUpdate(() => heard.push(2));
  memory.lastCheck = 5000;
  requestUpdateCheck(memory);
  assert.equal(memory.recheck, true);
  assert.equal(memory.lastCheck, 0);
  assert.deepEqual(heard, [1, 2]);
  stop();
  requestUpdateCheck(memory);
  assert.deepEqual(heard, [1, 2, 2]);
  stopSecond();
});

test("an old link's late answer is recognised and cannot touch the new link's memory", () => {
  const memory = blank();
  memoryFor("wzm_old", memory);
  assert.equal(liveMemory("wzm_old", memory), memory);
  memoryFor("wzm_new", memory).release = { version: "2.0.0", notes: "", sizeBytes: null };
  assert.equal(liveMemory("wzm_old", memory), null);
  assert.equal(memory.token, "wzm_new");
  assert.equal(memory.release?.version, "2.0.0");
  assert.equal(liveMemory("wzm_new", memory), memory);
});
