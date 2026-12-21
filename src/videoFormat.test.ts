import assert from "node:assert/strict";
import { test } from "node:test";
import { VIDEO_LOAD_LIMIT_MS, videoLabel, videoLine, videoState } from "./videoFormat";

test("before it is opened the tile says what it is and how big it is", () => {
  assert.equal(videoLine("idle", 7_759_462), "Video · 7.4 MB");
  assert.equal(videoLine("idle", 0), "Video", "no size known: just the kind");
  assert.equal(videoLine("idle", NaN), "Video");
});

test("while it loads and when it fails the tile says so in plain words", () => {
  assert.equal(videoLine("loading", 1_000_000), "Loading the video…");
  assert.equal(videoLine("failed", 1_000_000), "Could not play it. Tap to try again.");
  assert.equal(videoLine("ready", 1_048_576), "Video · 1.0 MB");
});

test("the screen reader label names the action each state offers", () => {
  assert.match(videoLabel("idle"), /play the video/i);
  assert.match(videoLabel("loading"), /loading/i);
  assert.match(videoLabel("failed"), /try again/i);
});

test("the player's status becomes one of the tile's states", () => {
  assert.equal(videoState("idle", false), "loading");
  assert.equal(videoState("loading", false), "loading");
  assert.equal(videoState("readyToPlay", false), "ready");
  assert.equal(videoState("error", false), "failed");
});

test("a video that has not loaded after the wait counts as failed, but one that loaded late is fine", () => {
  assert.equal(videoState("loading", true), "failed");
  assert.equal(videoState("idle", true), "failed");
  assert.equal(videoState("readyToPlay", true), "ready", "loaded after the wait: playing, not an error");
});

test("the wait is long enough for a 25 MB video on a slow connection to start but not forever", () => {
  assert.ok(VIDEO_LOAD_LIMIT_MS >= 15_000 && VIDEO_LOAD_LIMIT_MS <= 60_000);
});
