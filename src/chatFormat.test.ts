import assert from "node:assert/strict";
import { test } from "node:test";
import { modeLabel, stampOf } from "./chatFormat";

const NOW = new Date(2026, 11, 15, 18, 30);

test("a message from today shows its time, an older one shows its day, and no date shows nothing", () => {
  assert.match(stampOf(new Date(2026, 11, 15, 9, 5).toISOString(), NOW), /9:05|09:05/);
  assert.match(stampOf(new Date(2026, 11, 3, 9, 5).toISOString(), NOW), /3/);
  assert.equal(stampOf(null, NOW), "");
  assert.equal(stampOf("not a date", NOW), "");
});

test("who is answering a chat is said in plain words", () => {
  assert.equal(modeLabel("ai"), "AI is replying");
  assert.equal(modeLabel("human"), "You are replying");
  assert.equal(modeLabel("paused"), "AI is paused");
  assert.equal(modeLabel("something else"), "AI is paused");
});
