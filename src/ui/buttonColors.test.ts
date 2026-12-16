import assert from "node:assert/strict";
import { test } from "node:test";
import { buttonColors } from "./buttonColors";
import { color } from "./tokens";

const at = { pressed: false, disabled: false };

test("the primary button is Polaris's dark fill with white text", () => {
  const c = buttonColors("primary", "default", at);
  assert.equal(c.bg, color.bgFillBrand);
  assert.equal(c.ink, color.textBrandOnBgFill);
});

test("a critical primary button is red, and a critical secondary one has red text", () => {
  assert.equal(buttonColors("primary", "critical", at).bg, color.bgFillCritical);
  assert.equal(buttonColors("secondary", "critical", at).ink, color.textCritical);
});

test("a disabled button looks disabled whatever its look", () => {
  for (const variant of ["primary", "secondary", "tertiary", "plain"] as const) {
    assert.equal(buttonColors(variant, "default", { pressed: false, disabled: true }).ink, color.textDisabled, variant);
  }
  assert.equal(buttonColors("primary", "critical", { pressed: false, disabled: true }).bg, color.bgFillDisabled);
});

test("pressing a button changes it, but not while it is disabled", () => {
  assert.notEqual(buttonColors("secondary", "default", { pressed: true, disabled: false }).bg, buttonColors("secondary", "default", at).bg);
  assert.equal(buttonColors("secondary", "default", { pressed: true, disabled: true }).bg, buttonColors("secondary", "default", { pressed: false, disabled: true }).bg);
});

test("the plain button is a blue link with no box", () => {
  const c = buttonColors("plain", "default", at);
  assert.equal(c.ink, color.textLink);
  assert.equal(c.bg, "transparent");
  assert.equal(c.border, "transparent");
});

test("the secondary button has a hairline border", () => {
  assert.equal(buttonColors("secondary", "default", at).border, color.border);
});
