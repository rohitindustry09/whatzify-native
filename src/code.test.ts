import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCode, isCompleteCode } from "./code";

test("typing a code shows it as ABCD-EFGH, upper case, with the dash added for you", () => {
  assert.equal(formatCode("ab"), "AB");
  assert.equal(formatCode("abcd"), "ABCD");
  assert.equal(formatCode("abcde"), "ABCD-E");
  assert.equal(formatCode("abcdefgh"), "ABCD-EFGH");
});

test("pasting a code in any style works: spaces, dashes, lower case, extra text", () => {
  assert.equal(formatCode("abcd efgh"), "ABCD-EFGH");
  assert.equal(formatCode(" ABCD-EFGH "), "ABCD-EFGH");
  assert.equal(formatCode("ABCD-EFGH-JKLM"), "ABCD-EFGH"); // nothing past 8 characters
});

test("characters a code can never contain are dropped (no 0, O, 1, I, no symbols)", () => {
  assert.equal(formatCode("o0i1"), "");
  assert.equal(formatCode("a!b@c#d$"), "ABCD");
  assert.equal(formatCode("ab\u0000cd"), "ABCD");
});

test("only a full code can be sent", () => {
  assert.equal(isCompleteCode("ABCD-EFGH"), true);
  assert.equal(isCompleteCode("ABCD-EFG"), false);
  assert.equal(isCompleteCode(""), false);
  assert.equal(isCompleteCode("abcd-efgh"), false); // must be formatted first
});
