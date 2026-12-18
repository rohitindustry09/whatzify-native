import assert from "node:assert/strict";
import { test } from "node:test";
import { failureOf, tapAction, type TranslationState } from "./translationState";

const done = (open: boolean): TranslationState => ({ status: "done", text: "Hello", from: "hi", open });

test("the first tap starts translating", () => {
  assert.equal(tapAction(undefined), "start");
});

test("a tap while it is still translating does nothing", () => {
  assert.equal(tapAction({ status: "loading" }), "ignore");
});

test("a finished translation is hidden by a tap, and shown again by the next without asking Google again", () => {
  assert.equal(tapAction(done(true)), "hide");
  assert.equal(tapAction(done(false)), "show");
});

test("after a failure a tap tries again", () => {
  assert.equal(tapAction({ status: "error", reason: "network" }), "start");
});

test("every way the server can fail maps to a sentence the person can act on", () => {
  assert.equal(failureOf("network"), "network");
  assert.equal(failureOf("rate_limited"), "rate_limited");
  assert.equal(failureOf("too_long"), "too_long");
  assert.equal(failureOf("unavailable"), "unavailable");
  assert.equal(failureOf("server"), "server");
  assert.equal(failureOf("invalid_code"), "server"); // cannot happen for a translation, but never crash on it
});
