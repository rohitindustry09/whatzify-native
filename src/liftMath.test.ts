import assert from "node:assert/strict";
import { test } from "node:test";
import { liftFor } from "./liftMath";

test("a view whose bottom is hidden by the keyboard is lifted by exactly the hidden part", () => {
  assert.equal(liftFor(2400, 1500), 900); // bottom edge at 2400, keyboard starts at 1500
});

test("a view that already ends above the keyboard is not moved", () => {
  assert.equal(liftFor(1500, 1500), 0);
  assert.equal(liftFor(1200, 1500), 0); // the window itself shrank for the keyboard
});

test("the lift is a whole number and never negative or invalid", () => {
  assert.equal(liftFor(2400.4, 1500), 900);
  assert.equal(liftFor(Number.NaN, 1500), 0);
  assert.equal(liftFor(2400, Number.NaN), 0);
  assert.equal(liftFor(-5, 1500), 0);
});
