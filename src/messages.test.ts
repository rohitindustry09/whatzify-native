import assert from "node:assert/strict";
import { test } from "node:test";
import { pairMessage } from "./messages";

test("each way pairing can fail gets a plain sentence that says what to do next", () => {
  assert.match(pairMessage({ ok: false, reason: "invalid_code" }), /Mobile app/);
  assert.match(pairMessage({ ok: false, reason: "network" }), /internet/i);
  assert.match(pairMessage({ ok: false, reason: "server" }), /try again/i);
  assert.match(pairMessage({ ok: false, reason: "unauthorized" }), /signed out/i);
});

test("when tries run out, the wait is given in whole minutes, rounded up", () => {
  assert.match(pairMessage({ ok: false, reason: "rate_limited", retryAfterSec: 120 }), /2 minutes/);
  assert.match(pairMessage({ ok: false, reason: "rate_limited", retryAfterSec: 61 }), /2 minutes/);
  assert.match(pairMessage({ ok: false, reason: "rate_limited", retryAfterSec: 30 }), /1 minute\b/);
  assert.match(pairMessage({ ok: false, reason: "rate_limited" }), /few minutes/);
});
