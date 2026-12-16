import assert from "node:assert/strict";
import { test } from "node:test";
import type { PulseResult } from "./api";
import { createPulse } from "./pulse";

const ok = (marker: string): PulseResult => ({ ok: true, marker });

const harness = (results: PulseResult[]) => {
  let changes = 0;
  let i = 0;
  const pulse = createPulse({ poll: async () => results[Math.min(i++, results.length - 1)]!, onChange: () => { changes++; }, intervalMs: 4000 });
  return { pulse, changes: () => changes };
};

test("the first answer only sets the starting point: nothing has changed yet", async () => {
  const h = harness([ok("a")]);
  await h.pulse.tick();
  assert.equal(h.changes(), 0);
});

test("the same marker means nothing changed, a different one reloads exactly once", async () => {
  const h = harness([ok("a"), ok("a"), ok("b"), ok("b")]);
  for (let i = 0; i < 4; i++) await h.pulse.tick();
  assert.equal(h.changes(), 1);
});

test("a failed check changes nothing and does not forget the last marker", async () => {
  const h = harness([ok("a"), { ok: false, reason: "network" }, ok("a"), ok("b")]);
  for (let i = 0; i < 4; i++) await h.pulse.tick();
  assert.equal(h.changes(), 1);
});

test("a signed-out answer is passed on so the app can return to the pairing screen", async () => {
  let reason = "";
  const pulse = createPulse({ poll: async () => ({ ok: false, reason: "unauthorized" }), onChange: () => {}, onFailure: (r) => { reason = r; }, intervalMs: 4000 });
  await pulse.tick();
  assert.equal(reason, "unauthorized");
});

test("a check that is still running is not started a second time", async () => {
  let calls = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const pulse = createPulse({ poll: async () => { calls++; await gate; return ok("a"); }, onChange: () => {}, intervalMs: 4000 });
  const first = pulse.tick();
  const second = pulse.tick();
  release();
  await Promise.all([first, second]);
  assert.equal(calls, 1);
});

test("after stop, a late answer is ignored", async () => {
  let release: (r: PulseResult) => void = () => {};
  let changes = 0;
  let n = 0;
  const pulse = createPulse({
    poll: () => (n++ === 0 ? Promise.resolve(ok("a")) : new Promise<PulseResult>((resolve) => { release = resolve; })),
    onChange: () => { changes++; }, intervalMs: 4000,
  });
  await pulse.tick();
  const late = pulse.tick();
  pulse.stop();
  release(ok("b"));
  await late;
  assert.equal(changes, 0);
});

test("with syncOnFirst, the first answer also reloads, so a change that landed during the first load is not missed", async () => {
  let changes = 0;
  const pulse = createPulse({ poll: async () => ok("a"), onChange: () => { changes++; }, intervalMs: 4000, syncOnFirst: true });
  await pulse.tick();
  await pulse.tick();
  assert.equal(changes, 1); // only the first answer, not every one
});

test("stopping and starting again while a check is running does not wait for the old, discarded check", async () => {
  let calls = 0;
  const releases: Array<(r: PulseResult) => void> = [];
  const pulse = createPulse({ poll: () => { calls++; return new Promise<PulseResult>((resolve) => releases.push(resolve)); }, onChange: () => {}, intervalMs: 60_000 });
  pulse.start();
  pulse.stop();
  pulse.start();
  assert.equal(calls, 2); // the second start made its own check
  pulse.stop();
  releases.forEach((release) => release(ok("a")));
});
