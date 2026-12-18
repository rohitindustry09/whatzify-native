import assert from "node:assert/strict";
import { test } from "node:test";
import { isBusy, isNewerVersion, isPlainVersion, pickUpdate, stepFor, type ReleaseInfo, type UpdateStep } from "./appVersion";

const release = (version: string, over: Partial<ReleaseInfo> = {}): ReleaseInfo => ({ version, notes: "", sizeBytes: null, ...over });

test("versions compare by number, not as text", () => {
  assert.equal(isNewerVersion("1.2.0", "1.1.9"), true);
  assert.equal(isNewerVersion("1.10.0", "1.9.0"), true);
  assert.equal(isNewerVersion("2", "1.9.9"), true);
  assert.equal(isNewerVersion("1.1.0", "1.1.0"), false);
  assert.equal(isNewerVersion("1.0", "1.0.0"), false);
  assert.equal(isNewerVersion("1.0.0", "1.0.1"), false);
  assert.equal(isNewerVersion("1.0.0.1", "1.0.0"), true);
});

test("a version that is not plain numbers is never called newer", () => {
  for (const bad of ["", "latest", "1.2.0-beta", "1..2", "v1.2", "1.2.x"]) {
    assert.equal(isNewerVersion(bad, "1.0.0"), false, bad);
    assert.equal(isNewerVersion("9.9.9", bad), false, `current ${bad}`);
    assert.equal(isPlainVersion(bad), false, bad);
  }
  assert.equal(isPlainVersion("1.2.0"), true);
});

test("nothing is offered when there is nothing new", () => {
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: null, dismissed: [] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.1.0"), dismissed: [] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.2.0", release: release("1.1.0"), dismissed: [] }), null);
});

test("a newer build is offered as a download with its notes and size", () => {
  const offer = pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0", { notes: "Faster", sizeBytes: 78506713 }), dismissed: [] });
  assert.deepEqual(offer, { kind: "download", version: "1.2.0", notes: "Faster", sizeBytes: 78506713 });
});

test("an update already downloaded is offered as a restart", () => {
  assert.deepEqual(pickUpdate({ restartReady: true, current: "1.1.0", release: null, dismissed: [] }), { kind: "restart" });
});

test("a newer build comes before a restart, because a restart cannot cross to a new build", () => {
  const offer = pickUpdate({ restartReady: true, current: "1.1.0", release: release("1.2.0"), dismissed: [] });
  assert.equal(offer?.kind, "download");
});

test("tapping Later hides that notice only: a still newer build or a new restart comes back", () => {
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0"), dismissed: ["download:1.2.0"] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.3.0"), dismissed: ["download:1.2.0"] })?.kind, "download");
  assert.equal(pickUpdate({ restartReady: true, current: "1.1.0", release: null, dismissed: ["restart"] }), null);
  assert.equal(pickUpdate({ restartReady: true, current: "1.1.0", release: release("1.2.0"), dismissed: ["download:1.2.0"] })?.kind, "restart");
});

test("a download in progress is never hidden by an earlier Later", () => {
  const busy: UpdateStep = { phase: "downloading", version: "1.2.0", fraction: 0.4 };
  const offer = pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0"), dismissed: ["download:1.2.0"], step: busy });
  assert.equal(offer?.kind, "download");
});

test("a step only counts for the version it was started for", () => {
  const busy: UpdateStep = { phase: "downloading", version: "1.2.0", fraction: 0.4 };
  assert.deepEqual(stepFor(busy, "1.2.0"), busy);
  assert.deepEqual(stepFor(busy, "1.3.0"), { phase: "idle" });
  assert.deepEqual(stepFor({ phase: "idle" }, "1.2.0"), { phase: "idle" });
});

test("a download is busy while it is downloading and while the file is being prepared, and not otherwise", () => {
  const busy: UpdateStep[] = [{ phase: "downloading", version: "1.2.2", fraction: 0.4 }, { phase: "preparing", version: "1.2.2" }];
  const idle: UpdateStep[] = [{ phase: "idle" }, { phase: "ready", version: "1.2.2", uri: "file:///x.apk" }, { phase: "failed", version: "1.2.2", message: "no" }];
  for (const step of busy) assert.equal(isBusy(step), true, step.phase);
  for (const step of idle) assert.equal(isBusy(step), false, step.phase);
});

test("a build being prepared still belongs to its own version and keeps its notice on screen", () => {
  const step: UpdateStep = { phase: "preparing", version: "1.2.2" };
  assert.deepEqual(stepFor(step, "1.2.2"), step);
  assert.deepEqual(stepFor(step, "1.2.3"), { phase: "idle" });
  const offer = pickUpdate({ restartReady: false, current: "1.2.1", release: release("1.2.2"), dismissed: ["download:1.2.2"], step });
  assert.equal(offer?.kind, "download"); // sent away with "Later" before, but a download under way is always shown
});
