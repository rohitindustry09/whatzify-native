import assert from "node:assert/strict";
import { test } from "node:test";
import { reachedOffset, restoreTarget } from "./scrollMemory";

test("a list goes back to where it was left, once it is tall enough to be there", () => {
  assert.equal(restoreTarget(1200, 6000, 800), 1200);
  assert.equal(restoreTarget(1200, 1900, 800), 1100, "a list that is still filling in goes as far as it can for now");
  assert.equal(restoreTarget(5000, 3000, 800), 2200, "a list that became shorter ends at its bottom, not beyond it");
});

test("nothing is restored when there is nothing to restore or nothing to scroll yet", () => {
  assert.equal(restoreTarget(null, 6000, 800), null);
  assert.equal(restoreTarget(0, 6000, 800), null);
  assert.equal(restoreTarget(0.5, 6000, 800), null);
  assert.equal(restoreTarget(-30, 6000, 800), null);
  assert.equal(restoreTarget(Number.NaN, 6000, 800), null);
  assert.equal(restoreTarget(1200, 0, 800), null, "the list has not been measured yet");
  assert.equal(restoreTarget(1200, 6000, 0), null, "the screen has not been measured yet");
  assert.equal(restoreTarget(1200, 700, 800), null, "everything fits, so there is nothing to scroll");
});

test("the list counts as back in place when it is within a couple of points of where it was", () => {
  assert.equal(reachedOffset(1200, 1200), true);
  assert.equal(reachedOffset(1199, 1200), true);
  assert.equal(reachedOffset(1202, 1200), true);
  assert.equal(reachedOffset(1100, 1200), false);
  assert.equal(reachedOffset(0, 1200), false);
});
