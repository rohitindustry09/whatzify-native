import assert from "node:assert/strict";
import { test } from "node:test";
import { FONT_FAMILY, weightOf } from "./fontWeight";

test("Polaris weights land on the nearest Inter file", () => {
  assert.equal(weightOf(450), "regular");
  assert.equal(weightOf(550), "medium");
  assert.equal(weightOf(650), "semibold");
  assert.equal(weightOf(700), "bold");
});

test("React Native's own weights are understood", () => {
  assert.equal(weightOf("normal"), "regular");
  assert.equal(weightOf("bold"), "bold");
  assert.equal(weightOf("500"), "medium");
  assert.equal(weightOf("600"), "semibold");
  assert.equal(weightOf("700"), "bold");
  assert.equal(weightOf("800"), "bold");
  assert.equal(weightOf("900"), "bold");
});

test("a missing or unreadable weight is regular", () => {
  assert.equal(weightOf(undefined), "regular");
  assert.equal(weightOf(null), "regular");
  assert.equal(weightOf("heavy"), "regular");
  assert.equal(weightOf(Number.NaN), "regular");
});

test("every weight has an Inter family name that the font package exports", () => {
  assert.deepEqual(Object.values(FONT_FAMILY).sort(), ["Inter_400Regular", "Inter_500Medium", "Inter_600SemiBold", "Inter_700Bold"]);
});
