import assert from "node:assert/strict";
import { test } from "node:test";
import { avatarColors, initialsOf } from "./initials";

test("a name gives one or two capital letters", () => {
  assert.equal(initialsOf("Asha"), "A");
  assert.equal(initialsOf("asha verma"), "AV");
  assert.equal(initialsOf("  Asha   Kumari  Verma "), "AK");
});

test("other alphabets work too", () => {
  assert.equal(initialsOf("रोहित शर्मा"), "रश");
});

test("a phone number has no initials, so the avatar shows a person", () => {
  assert.equal(initialsOf("+91 98765 43210"), null);
  assert.equal(initialsOf("919876543210"), null);
  assert.equal(initialsOf(""), null);
  assert.equal(initialsOf("   "), null);
});

test("a name that starts with a number but has a word after it uses that word", () => {
  assert.equal(initialsOf("2nd Floor Meera"), "FM");
});

test("the same name always gets the same colour, and the colours vary", () => {
  assert.deepEqual(avatarColors("Asha"), avatarColors("Asha"));
  const seen = new Set(["Asha", "Bob", "Chitra", "Dev", "Esha", "Farah", "Gita", "Hari", "Indu"].map((n) => avatarColors(n).bg));
  assert.ok(seen.size >= 3);
});
