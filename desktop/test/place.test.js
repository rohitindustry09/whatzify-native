const test = require("node:test");
const assert = require("node:assert/strict");
const { placeFor, DEFAULT_SIZE } = require("../lib/place");

const screen1 = { x: 0, y: 0, width: 1366, height: 728 };

test("the window opens where it was closed", () => {
  assert.deepEqual(placeFor({ x: 50, y: 40, width: 1000, height: 600 }, [screen1]), { x: 50, y: 40, width: 1000, height: 600 });
});

test("a window that was on a screen which is gone opens in the middle at its usual size", () => {
  assert.deepEqual(placeFor({ x: 2500, y: 40, width: 1000, height: 600 }, [screen1]), { width: 1000, height: 600 });
});

test("the first start, or a saved place that makes no sense, uses the usual size and never more than the screen", () => {
  for (const odd of [null, undefined, "x", {}, { x: 1, y: 1, width: "a", height: 5 }, { x: NaN, y: 0, width: 900, height: 700 }]) {
    const place = placeFor(odd, [screen1]);
    assert.deepEqual(place, { width: Math.min(DEFAULT_SIZE.width, 1366), height: Math.min(DEFAULT_SIZE.height, 728) });
  }
});
