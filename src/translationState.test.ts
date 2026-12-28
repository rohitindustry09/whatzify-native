import assert from "node:assert/strict";
import { test } from "node:test";
import { chatNeedsTranslation, failureOf, nextBatch, setAllOpen, tapAction, type TranslationState } from "./translationState";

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

// ---- the whole chat ----

const say = (id: string, text: string) => ({ id, text });
const TAMIL = "உங்கள் கார்ட் தற்போது காலியாக உள்ளது.";

test("the whole-chat button is only there when something in the chat is not English", () => {
  assert.equal(chatNeedsTranslation([say("1", "Hello, how much is it?"), say("2", "Your cart is empty.")]), false);
  assert.equal(chatNeedsTranslation([say("1", "Hello"), say("2", TAMIL)]), true);
});

test("the whole chat is translated newest first, a few at a time, without asking for a message twice", () => {
  const chat = [say("1", TAMIL), say("2", TAMIL), say("3", "Thank you very much"), say("4", TAMIL)];
  assert.deepEqual(nextBatch(chat, {}, 2).map((m) => m.id), ["4", "2"]);
  assert.deepEqual(nextBatch(chat, { 4: { status: "done", text: "x", from: "ta", open: true }, 2: { status: "loading" } }, 2).map((m) => m.id), ["1"]);
  assert.deepEqual(nextBatch(chat, { 4: { status: "error", reason: "unavailable" } }, 5).map((m) => m.id), ["2", "1"], "a failed one waits for a tap, so a bad one is not asked for over and over");
});

test("a message too long for the translator is never put in a batch", () => {
  assert.deepEqual(nextBatch([say("1", TAMIL.repeat(200))], {}, 5), []);
});

test("one button shows or hides every finished translation and forgets the failures, so they are tried again", () => {
  const states = { a: { status: "done", text: "x", from: "ta", open: false }, b: { status: "done", text: "y", from: "en", open: false }, c: { status: "error", reason: "network" }, d: { status: "loading" } } as const;
  assert.deepEqual(setAllOpen(states, true), { a: { ...states.a, open: true }, b: states.b, d: states.d }, "text that was English all along gets no extra line");
  assert.deepEqual(setAllOpen({ a: { ...states.a, open: true } }, false), { a: states.a });
});
