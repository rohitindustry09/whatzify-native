import assert from "node:assert/strict";
import { test } from "node:test";
import { shareAnswer } from "./shareAnswer";

test("two askers at nearly the same time get one answer, and a later one asks again", async () => {
  let asked = 0, now = 0;
  const ask = shareAnswer(async () => ++asked, 3_000, () => now);
  assert.deepEqual(await Promise.all([ask(), ask()]), [1, 1]);
  now = 2_999;
  assert.equal(await ask(), 1);
  now = 3_000;
  assert.equal(await ask(), 2);
});

test("a clock that jumped back asks again, and a failure is not handed out twice", async () => {
  let asked = 0, now = 10_000;
  const ask = shareAnswer(async () => { asked++; if (asked === 1) throw new Error("no"); return asked; }, 3_000, () => now);
  await assert.rejects(ask());
  assert.equal(await ask(), 2);
  now = 5_000;
  assert.equal(await ask(), 3);
});
