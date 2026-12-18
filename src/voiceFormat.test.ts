import assert from "node:assert/strict";
import { test } from "node:test";
import { DRIFT_SECONDS, clock, fractionFromTap, glidePlan, playedFraction, timeText } from "./voiceFormat";

test("a time reads as minutes and seconds", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(7), "0:07");
  assert.equal(clock(59.9), "0:59");
  assert.equal(clock(65), "1:05");
  assert.equal(clock(600), "10:00");
  assert.equal(clock(3725), "1:02:05");
});

test("a time that makes no sense reads as zero", () => {
  for (const bad of [NaN, -3, Infinity, Number.NEGATIVE_INFINITY]) assert.equal(clock(bad), "0:00", String(bad));
});

test("progress is how far through the voice note it is, never outside 0 to 1", () => {
  assert.equal(playedFraction(5, 20), 0.25);
  assert.equal(playedFraction(0, 20), 0);
  assert.equal(playedFraction(25, 20), 1);
  assert.equal(playedFraction(-2, 20), 0);
});

test("with no known length there is no progress to show", () => {
  for (const duration of [0, NaN, -1, Infinity]) assert.equal(playedFraction(5, duration), 0, String(duration));
});

test("tapping the bar picks a place along it, kept inside the bar", () => {
  assert.equal(fractionFromTap(50, 200), 0.25);
  assert.equal(fractionFromTap(0, 200), 0);
  assert.equal(fractionFromTap(250, 200), 1);
  assert.equal(fractionFromTap(-10, 200), 0);
  assert.equal(fractionFromTap(50, 0), 0);
  assert.equal(fractionFromTap(NaN, 200), 0);
});

test("the time under the bar shows the position and, when known, the whole length", () => {
  assert.equal(timeText(5, 23), "0:05 / 0:23");
  assert.equal(timeText(0, 23), "0:00 / 0:23");
  assert.equal(timeText(5, 0), "0:05");
  assert.equal(timeText(5, NaN), "0:05");
});

// ---- how the bar moves -------------------------------------------------------------------------------------------

const plan = (over: Partial<Parameters<typeof glidePlan>[0]> = {}) => glidePlan({ current: 5, duration: 20, playing: true, shown: 0.25, running: false, ...over });

test("while playing, the bar runs smoothly to the end over the time that is left", () => {
  assert.deepEqual(plan(), { kind: "run", from: 0.25, ms: 15_000 });
  assert.deepEqual(plan({ current: 0, shown: 0 }), { kind: "run", from: 0, ms: 20_000 });
});

test("a bar that is already running close to the right place is left alone, so it never stutters", () => {
  assert.deepEqual(plan({ running: true, shown: 0.26 }), { kind: "keep" });
  assert.deepEqual(plan({ running: true, shown: 0.25 + DRIFT_SECONDS / 20 - 0.001 }), { kind: "keep" });
  // the player's position is reported a quarter second late, which must never restart a running bar
  assert.deepEqual(plan({ running: true, shown: 0.25 + 0.25 / 20 }), { kind: "keep" });
});

test("a bar that drifted, or that was tapped to a new place, starts again from where the audio really is", () => {
  assert.deepEqual(plan({ running: true, shown: 0.6 }), { kind: "run", from: 0.25, ms: 15_000 });
  assert.deepEqual(plan({ running: true, shown: 0.25 - DRIFT_SECONDS / 20 - 0.01 }), { kind: "run", from: 0.25, ms: 15_000 });
});

test("when paused or stopped, the bar sits exactly at the audio position", () => {
  assert.deepEqual(plan({ playing: false }), { kind: "set", to: 0.25 });
  assert.deepEqual(plan({ playing: false, current: 0 }), { kind: "set", to: 0 });
  assert.deepEqual(plan({ playing: false, current: 99 }), { kind: "set", to: 1 });
});

test("with no known length, or at the very end, there is nothing to glide", () => {
  for (const duration of [0, NaN, -4, Infinity]) assert.deepEqual(plan({ duration }), { kind: "set", to: 0 }, String(duration));
  assert.deepEqual(plan({ current: 20 }), { kind: "set", to: 1 });
  assert.deepEqual(plan({ current: 21 }), { kind: "set", to: 1 });
});
