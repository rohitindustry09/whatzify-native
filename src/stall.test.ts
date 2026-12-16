import assert from "node:assert/strict";
import { test } from "node:test";
import { watchStall } from "./stall";

function clock() {
  let now = 0;
  let tick: () => void = () => undefined;
  let stopped = false;
  return {
    advance: (ms: number) => { now += ms; tick(); },
    deps: {
      now: () => now,
      every: ((fn: () => void) => { tick = () => { if (!stopped) fn(); }; return 1; }) as unknown as typeof setInterval,
      stopEvery: (() => { stopped = true; }) as unknown as typeof clearInterval,
    },
    isStopped: () => stopped,
  };
}

test("a download that keeps making progress is never called stalled", () => {
  const c = clock();
  let stalls = 0;
  const watch = watchStall(60_000, () => stalls++, c.deps);
  for (let i = 0; i < 10; i++) { c.advance(30_000); watch.touch(); }
  assert.equal(stalls, 0);
  watch.stop();
});

test("a download that stops making progress is called stalled once, after the limit", () => {
  const c = clock();
  let stalls = 0;
  watchStall(60_000, () => stalls++, c.deps);
  c.advance(59_000);
  assert.equal(stalls, 0);
  c.advance(2_000);
  assert.equal(stalls, 1);
  c.advance(120_000);
  assert.equal(stalls, 1);
  assert.equal(c.isStopped(), true);
});

test("stopping the watch means it never fires", () => {
  const c = clock();
  let stalls = 0;
  const watch = watchStall(60_000, () => stalls++, c.deps);
  watch.stop();
  c.advance(500_000);
  assert.equal(stalls, 0);
});
