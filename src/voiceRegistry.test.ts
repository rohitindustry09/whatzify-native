import assert from "node:assert/strict";
import { test } from "node:test";
import { createVoiceRegistry } from "./voiceRegistry";

test("starting a voice note stops the one that was playing", () => {
  const stopped: string[] = [];
  const voices = createVoiceRegistry();
  voices.claim("a", () => stopped.push("a"));
  voices.claim("b", () => stopped.push("b"));
  assert.deepEqual(stopped, ["a"]);
  voices.claim("c", () => stopped.push("c"));
  assert.deepEqual(stopped, ["a", "b"]);
});

test("claiming again with the same voice note stops nothing", () => {
  const stopped: string[] = [];
  const voices = createVoiceRegistry();
  voices.claim("a", () => stopped.push("a"));
  voices.claim("a", () => stopped.push("a"));
  assert.deepEqual(stopped, []);
});

test("a voice note that finished is forgotten, so the next one has nobody to stop", () => {
  const stopped: string[] = [];
  const voices = createVoiceRegistry();
  voices.claim("a", () => stopped.push("a"));
  voices.release("a");
  voices.claim("b", () => stopped.push("b"));
  assert.deepEqual(stopped, []);
});

test("an old voice note letting go never removes a newer one", () => {
  const stopped: string[] = [];
  const voices = createVoiceRegistry();
  voices.claim("a", () => stopped.push("a"));
  voices.claim("b", () => stopped.push("b"));
  voices.release("a"); // a was already stopped by b; it must not forget b
  voices.claim("c", () => stopped.push("c"));
  assert.deepEqual(stopped, ["a", "b"]);
});
