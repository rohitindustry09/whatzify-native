import assert from "node:assert/strict";
import { test } from "node:test";
import { canSuggest, suggestErrorLine, suggestHeadline, SUGGEST_WAIT_MS } from "./suggest";

test("the sparkle is offered only in the reply tab of a chat that is open for typing", () => {
  assert.equal(canSuggest("reply", { blocked: false, optedOut: false }, false), true);
  assert.equal(canSuggest("note", { blocked: false, optedOut: false }, false), false, "a private note is not a reply");
  assert.equal(canSuggest("reply", { blocked: true, optedOut: false }, false), false);
  assert.equal(canSuggest("reply", { blocked: false, optedOut: true }, false), false);
  assert.equal(canSuggest("reply", null, false), false, "no chat loaded yet");
  assert.equal(canSuggest("reply", { blocked: false, optedOut: false }, true), false, "an action is already running");
});

test("each way a suggestion can fail has one plain sentence", () => {
  assert.match(suggestErrorLine("network"), /connection/i);
  assert.match(suggestErrorLine("nothing_to_answer"), /customer/i);
  assert.match(suggestErrorLine("too_slow"), /too long|slow/i);
  assert.match(suggestErrorLine("busy"), /already|one moment|still/i);
  assert.match(suggestErrorLine("rate_limited"), /too many|wait/i);
  assert.match(suggestErrorLine("unavailable"), /not available|try again/i);
  assert.match(suggestErrorLine("not_found"), /no longer|not found|gone/i);
  assert.match(suggestErrorLine("server"), /went wrong|try again/i);
});

test("the tray says whether it holds a drafted reply or follow-ups to pick from", () => {
  assert.deepEqual(suggestHeadline("reply"), { title: "AI suggested reply", hint: "Not sent yet" });
  assert.deepEqual(suggestHeadline("options"), { title: "Nothing new to answer", hint: "Pick a follow-up. Nothing is sent until you press Send." });
});

test("the phone waits a little longer than the server does, so the server's own answer is what is shown", () => {
  assert.ok(SUGGEST_WAIT_MS > 60_000, "the server gives up at 60 seconds");
  assert.ok(SUGGEST_WAIT_MS <= 90_000);
});
