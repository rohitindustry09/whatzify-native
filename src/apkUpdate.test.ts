import assert from "node:assert/strict";
import { test } from "node:test";
import { downloadAndInstall, installDownloaded, type ApkIo } from "./apkUpdate";
import type { UpdateStep } from "./appVersion";

const TARGET = { url: "https://whatzify.rentpr.in/api/m/app-download", headers: { Authorization: "Bearer wzm_x" } };
const URI = "file:///cache/whatzify-update.apk";
const MB = 1024 * 1024;

type Fake = ApkIo & { steps: UpdateStep[]; removed: string[]; installed: string[]; calls: string[] };
function fake(over: Partial<ApkIo> = {}): Fake {
  const f: Fake = {
    steps: [], removed: [], installed: [], calls: [],
    download: over.download ?? (async (_url, _headers, onProgress) => { f.calls.push("download"); onProgress(10 * MB, 40 * MB); onProgress(40 * MB, 40 * MB); return { status: 200, uri: URI }; }),
    sizeOf: over.sizeOf ?? (async () => 40 * MB),
    remove: over.remove ?? (async (uri) => { f.removed.push(uri); }),
    install: over.install ?? (async (uri) => { f.calls.push("install"); f.installed.push(uri); }),
  };
  return f;
}
const run = (io: Fake, over: { sizeBytes?: number | null } = {}) =>
  downloadAndInstall({ target: TARGET, version: "1.2.0", sizeBytes: over.sizeBytes === undefined ? 40 * MB : over.sizeBytes }, io, (step) => io.steps.push(step));

test("a good download shows progress, then hands the file to Android's installer", async () => {
  const io = fake();
  await run(io);
  assert.deepEqual(io.steps.map((s) => s.phase), ["downloading", "downloading", "downloading", "preparing", "ready"]);
  const fractions = io.steps.flatMap((s) => (s.phase === "downloading" ? [s.fraction] : []));
  assert.deepEqual(fractions, [null, 0.25, 1]);
  assert.deepEqual(io.steps.at(-1), { phase: "ready", version: "1.2.0", uri: URI });
  assert.deepEqual(io.installed, [URI]);
  assert.deepEqual(io.calls, ["download", "install"]);
});

test("progress falls back to the announced size when the server does not say how big the file is", async () => {
  const io = fake({ download: async (_u, _h, onProgress) => { onProgress(10 * MB, -1); return { status: 200, uri: URI }; } });
  await run(io);
  const fractions = io.steps.flatMap((s) => (s.phase === "downloading" ? [s.fraction] : []));
  assert.deepEqual(fractions, [null, 0.25]);
});

test("progress is unknown, never wrong, when nothing says how big the file is", async () => {
  const io = fake({ download: async (_u, _h, onProgress) => { onProgress(10 * MB, -1); return { status: 200, uri: URI }; }, sizeOf: async () => 10 * MB });
  await run(io, { sizeBytes: null });
  const fractions = io.steps.flatMap((s) => (s.phase === "downloading" ? [s.fraction] : []));
  assert.deepEqual(fractions, [null]); // one "connecting, size unknown" and no number at all: a repeat of "still unknown" is not sent
});

test("the download is asked for with the phone's own login and nothing else", async () => {
  let seen: { url: string; headers: Record<string, string> } | null = null;
  const io = fake({ download: async (url, headers) => { seen = { url, headers }; return { status: 200, uri: URI }; } });
  await run(io);
  assert.deepEqual(seen, { url: TARGET.url, headers: TARGET.headers });
});

test("each way the server can say no gets its own plain sentence, and nothing is installed", async () => {
  const wording = new Map<number, RegExp>([[401, /linked/i], [404, /no new version|not available/i], [429, /too many|wait/i], [503, /not set up|ready to share/i], [502, /try again/i], [500, /try again/i]]);
  for (const [status, expected] of wording) {
    const io = fake({ download: async () => ({ status, uri: URI }) });
    await run(io);
    const last = io.steps.at(-1);
    assert.equal(last?.phase, "failed", String(status));
    assert.match(last?.phase === "failed" ? last.message : "", expected, String(status));
    assert.deepEqual(io.installed, [], String(status));
    assert.deepEqual(io.removed, [URI], String(status));
  }
});

test("a dropped connection is a retryable failure, not a crash", async () => {
  const io = fake({ download: async () => { throw new Error("network"); } });
  await run(io);
  const last = io.steps.at(-1);
  assert.equal(last?.phase, "failed");
  assert.match(last?.phase === "failed" ? last.message : "", /connection/i);
  assert.deepEqual(io.installed, []);
});

test("a file that is the wrong size is thrown away and never installed", async () => {
  for (const size of [12 * MB, null, 100]) {
    const io = fake({ sizeOf: async () => size });
    await run(io);
    assert.equal(io.steps.at(-1)?.phase, "failed", String(size));
    assert.deepEqual(io.installed, [], String(size));
    assert.deepEqual(io.removed, [URI], String(size));
  }
});

test("with no announced size, a file of a plausible size is still accepted", async () => {
  const io = fake({ sizeOf: async () => 33 * MB });
  await run(io, { sizeBytes: null });
  assert.equal(io.steps.at(-1)?.phase, "ready");
  assert.deepEqual(io.installed, [URI]);
});

test("if the installer cannot be opened the file is kept and the failure says what to do", async () => {
  const io = fake({ install: async () => { throw new Error("no activity"); } });
  await run(io);
  const last = io.steps.at(-1);
  assert.equal(last?.phase, "failed");
  assert.match(last?.phase === "failed" ? last.message : "", /installer/i);
  assert.deepEqual(io.removed, []);
});

test("installing the already downloaded file again opens the installer without downloading", async () => {
  const io = fake();
  const next = await installDownloaded({ version: "1.2.0", uri: URI }, io);
  assert.deepEqual(next, { phase: "ready", version: "1.2.0", uri: URI });
  assert.deepEqual(io.calls, ["install"]);
  const broken = fake({ install: async () => { throw new Error("gone"); } });
  assert.equal((await installDownloaded({ version: "1.2.0", uri: URI }, broken)).phase, "failed");
});

test("a second tap while a download runs does not start another one", async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let downloads = 0;
  const io = fake({ download: async () => { downloads++; await gate; return { status: 200, uri: URI }; } });
  const first = run(io);
  const second = run(io);
  await second;
  assert.equal(downloads, 1);
  assert.equal(io.steps.filter((s) => s.phase === "downloading").length, 1);
  release();
  await first;
  assert.equal(io.steps.at(-1)?.phase, "ready");
  const again = fake();
  await run(again);
  assert.equal(again.steps.at(-1)?.phase, "ready");
});

test("the guard lets go after a failure, so Try again works", async () => {
  const broken = fake({ download: async () => { throw new Error("network"); } });
  await run(broken);
  assert.equal(broken.steps.at(-1)?.phase, "failed");
  const retry = fake();
  await run(retry);
  assert.equal(retry.steps.at(-1)?.phase, "ready");
});

test("if the phone was unlinked while the file came down, the file is thrown away and the installer is never opened", async () => {
  const io = fake();
  await downloadAndInstall({ target: TARGET, version: "1.2.0", sizeBytes: 40 * MB, linked: () => false }, io, (step) => io.steps.push(step));
  assert.deepEqual(io.installed, []);
  assert.deepEqual(io.removed, [URI]);
  assert.equal(io.steps.some((s) => s.phase === "ready"), false);
});

test("progress is reported once per whole percent, not once per chunk that arrives", async () => {
  const CHUNKS = 5000;
  const io = fake({ download: async (_u, _h, onProgress) => { for (let i = 1; i <= CHUNKS; i++) onProgress((40 * MB * i) / CHUNKS, 40 * MB); return { status: 200, uri: URI }; } });
  await run(io);
  const fractions = io.steps.flatMap((s) => (s.phase === "downloading" ? [s.fraction] : []));
  assert.equal(fractions[0], null); // "connecting" comes first
  const numbers = fractions.slice(1) as number[];
  assert.ok(numbers.length <= 101, `${numbers.length} reports`);
  assert.ok(numbers.every((f, i) => i === 0 || f > (numbers[i - 1] as number)), "never goes backwards or repeats");
  assert.equal(numbers.at(-1), 1);
});

test("a duplicate or backwards progress report changes nothing on screen", async () => {
  const io = fake({ download: async (_u, _h, onProgress) => { onProgress(20 * MB, 40 * MB); onProgress(20 * MB, 40 * MB); onProgress(19 * MB, 40 * MB); onProgress(40 * MB, 40 * MB); return { status: 200, uri: URI }; } });
  await run(io);
  const fractions = io.steps.flatMap((s) => (s.phase === "downloading" ? [s.fraction] : []));
  assert.deepEqual(fractions, [null, 0.5, 1]);
});

test("after the last byte the screen says it is preparing, so the bar never sits at 100% with nothing happening", async () => {
  const io = fake();
  await run(io);
  const phases = io.steps.map((s) => s.phase);
  const last = phases.lastIndexOf("downloading");
  assert.equal(phases[last + 1], "preparing");
  assert.equal(phases[last + 2], "ready");
  assert.deepEqual(io.steps[last + 1], { phase: "preparing", version: "1.2.0" });
});

test("a file that fails its check goes from preparing to a plain failure, and a stopped installer does too", async () => {
  const small = fake({ sizeOf: async () => 5 });
  await run(small);
  assert.deepEqual(small.steps.slice(-2).map((s) => s.phase), ["preparing", "failed"]);
  const noInstaller = fake({ install: async () => { throw new Error("no installer"); } });
  await run(noInstaller);
  assert.deepEqual(noInstaller.steps.slice(-2).map((s) => s.phase), ["preparing", "failed"]);
});
