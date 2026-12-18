import assert from "node:assert/strict";
import { test } from "node:test";
import { percentOf, progressText } from "./progressFormat";

const MB = 1024 * 1024;

test("a fraction becomes a whole percent between 0 and 100, and an unknown one stays unknown", () => {
  assert.equal(percentOf(null), null);
  assert.equal(percentOf(0), 0);
  assert.equal(percentOf(0.426), 43);
  assert.equal(percentOf(1), 100);
  assert.equal(percentOf(1.4), 100);
  assert.equal(percentOf(-0.2), 0);
  assert.equal(percentOf(Number.NaN), null);
});

test("how much of the file has arrived is told in megabytes, and left out when the size is not known", () => {
  assert.equal(progressText(0.5, 78_506_713), "37 of 75 MB");
  assert.equal(progressText(1, 78_506_713), "75 of 75 MB");
  assert.equal(progressText(0, 78_506_713), "0 of 75 MB");
  assert.equal(progressText(0.5, 300 * 1024), "1 of 1 MB"); // never "0 MB" for a small file
  assert.equal(progressText(null, 40 * MB), "");
  assert.equal(progressText(0.5, null), "");
  assert.equal(progressText(0.5, 0), "");
});
