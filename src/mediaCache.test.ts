import assert from "node:assert/strict";
import { test } from "node:test";
import { createPhotoCache, type CacheEntry, type CacheIo } from "./mediaCache";

const DIR = "file:///cache/whatzify-photos/";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 17, 12, 0, 0);
const URL1 = "https://whatzify.example/media/p1?e=1&s=" + "a".repeat(64);
const URL2 = "https://whatzify.example/media/p1?e=2&s=" + "b".repeat(64);

/** A pretend phone folder. status and failure steer what the next downloads do. */
function fakeIo(opts: { status?: () => number; failAfterPart?: boolean; offline?: boolean } = {}) {
  const files = new Map<string, { size: number; modifiedAt: number }>();
  const state = { downloads: 0, listFails: false };
  const io: CacheIo = {
    dir: DIR,
    ensureDir: async () => undefined,
    exists: async (path) => files.has(path),
    async download(_url, path) {
      state.downloads += 1;
      if (opts.offline) throw new Error("offline");
      files.set(path, { size: 100, modifiedAt: NOW });
      if (opts.failAfterPart) throw new Error("connection dropped");
      return opts.status?.() ?? 200;
    },
    async move(from, to) {
      const f = files.get(from);
      if (!f) throw new Error("no such file");
      files.delete(from);
      files.set(to, f);
    },
    async remove(path) { files.delete(path); },
    async list(): Promise<CacheEntry[]> {
      if (state.listFails) throw new Error("cannot read the folder");
      return [...files.entries()].map(([path, f]) => ({ name: path.slice(DIR.length), size: f.size, modifiedAt: f.modifiedAt }));
    },
  };
  return { io, files, state };
}
const cacheOf = (io: CacheIo, over: { maxBytes?: number; maxAgeMs?: number } = {}) => createPhotoCache(io, { now: () => NOW, ...over });
const put = (files: Map<string, { size: number; modifiedAt: number }>, name: string, size: number, age: number) => files.set(DIR + name, { size, modifiedAt: NOW - age });

test("the first view downloads the photo and the next one finds it on the phone", async () => {
  const { io, state } = fakeIo();
  const cache = cacheOf(io);
  assert.equal(cache.peek("p1", "image/jpeg"), null);
  assert.equal(await cache.get("p1", "image/jpeg", URL1), `${DIR}p1.jpg`);
  assert.equal(await cache.get("p1", "image/jpeg", URL1), `${DIR}p1.jpg`);
  assert.equal(state.downloads, 1);
  assert.equal(cache.peek("p1", "image/jpeg"), `${DIR}p1.jpg`);
});

test("a new link for the same photo still finds the saved copy", async () => {
  const { io, state } = fakeIo();
  const cache = cacheOf(io);
  await cache.get("p1", "image/jpeg", URL1);
  assert.equal(await cache.get("p1", "image/jpeg", URL2), `${DIR}p1.jpg`); // the link changes every few hours, the photo's own id does not
  assert.equal(state.downloads, 1);
});

test("a photo already on the phone from an earlier visit is found without downloading", async () => {
  const { io, files, state } = fakeIo();
  put(files, "p1.jpg", 100, DAY);
  assert.equal(await cacheOf(io).get("p1", "image/jpeg", URL1), `${DIR}p1.jpg`);
  assert.equal(state.downloads, 0);
});

test("two views at the same moment share one download", async () => {
  const { io, state } = fakeIo();
  const cache = cacheOf(io);
  const [a, b] = await Promise.all([cache.get("p1", "image/jpeg", URL1), cache.get("p1", "image/jpeg", URL1)]);
  assert.equal(a, b);
  assert.equal(state.downloads, 1);
});

test("a bad answer or no connection saves nothing and can be tried again", async () => {
  let status = 404;
  const { io, files, state } = fakeIo({ status: () => status });
  const cache = cacheOf(io);
  assert.equal(await cache.get("p1", "image/jpeg", URL1), null);
  assert.equal(files.size, 0);
  status = 200;
  assert.equal(await cache.get("p1", "image/jpeg", URL1), `${DIR}p1.jpg`);
  assert.equal(state.downloads, 2);

  const off = fakeIo({ offline: true });
  assert.equal(await cacheOf(off.io).get("p2", "image/png", URL1), null);
  assert.equal(off.files.size, 0);
});

test("a download that breaks halfway leaves no half photo behind", async () => {
  const { io, files } = fakeIo({ failAfterPart: true });
  assert.equal(await cacheOf(io).get("p1", "image/jpeg", URL1), null);
  assert.equal(files.size, 0);
});

test("an id that could point outside the folder is refused without any download", async () => {
  const { io, state } = fakeIo();
  const cache = cacheOf(io);
  for (const id of ["../x", "a/b", "a\\b", "", "p1.jpg", "a".repeat(80), "p 1"]) assert.equal(await cache.get(id, "image/jpeg", URL1), null, id);
  assert.equal(state.downloads, 0);
});

test("the file ending follows the photo's type", async () => {
  const { io } = fakeIo();
  const cache = cacheOf(io);
  assert.equal(await cache.get("a", "image/png", URL1), `${DIR}a.png`);
  assert.equal(await cache.get("b", "image/webp", URL1), `${DIR}b.webp`);
  assert.equal(await cache.get("c", "image/gif", URL1), `${DIR}c.gif`);
  assert.equal(await cache.get("d", "image/heic", URL1), `${DIR}d.img`);
});

test("a copy that cannot be shown is forgotten so the next view downloads it again", async () => {
  const { io, files, state } = fakeIo();
  const cache = cacheOf(io);
  await cache.get("p1", "image/jpeg", URL1);
  await cache.forget("p1", "image/jpeg");
  assert.equal(files.size, 0);
  assert.equal(cache.peek("p1", "image/jpeg"), null);
  await cache.get("p1", "image/jpeg", URL1);
  assert.equal(state.downloads, 2);
});

test("tidying removes photos older than a month and keeps newer ones", async () => {
  const { io, files } = fakeIo();
  put(files, "old.jpg", 100, 31 * DAY);
  put(files, "new.jpg", 100, 2 * DAY);
  const cache = cacheOf(io);
  await cache.prune();
  assert.deepEqual([...files.keys()], [`${DIR}new.jpg`]);
});

test("tidying trims the oldest photos until the rest fit the size limit", async () => {
  const { io, files } = fakeIo();
  put(files, "a.jpg", 100, 3 * DAY);
  put(files, "b.jpg", 100, 2 * DAY);
  put(files, "c.jpg", 100, 1 * DAY);
  await cacheOf(io, { maxBytes: 250 }).prune();
  assert.deepEqual([...files.keys()].sort(), [`${DIR}b.jpg`, `${DIR}c.jpg`]);
});

test("tidying also removes a half-finished download that was left over", async () => {
  const { io, files } = fakeIo();
  put(files, "p1.jpg.part", 50, 2 * HOUR);
  put(files, "p2.jpg.part", 50, 5 * 60_000); // a download that may still be running
  await cacheOf(io).prune();
  assert.deepEqual([...files.keys()], [`${DIR}p2.jpg.part`]);
});

test("tidying makes the phone forget a photo it removed", async () => {
  const { io, files } = fakeIo();
  const cache = cacheOf(io, { maxAgeMs: DAY });
  await cache.get("p1", "image/jpeg", URL1);
  files.set(`${DIR}p1.jpg`, { size: 100, modifiedAt: NOW - 2 * DAY });
  await cache.prune();
  assert.equal(cache.peek("p1", "image/jpeg"), null);
});

test("clearing removes every saved photo and forgets them", async () => {
  const { io, files, state } = fakeIo();
  const cache = cacheOf(io);
  await cache.get("p1", "image/jpeg", URL1);
  put(files, "other.png", 10, DAY);
  await cache.clear();
  assert.equal(files.size, 0);
  assert.equal(cache.peek("p1", "image/jpeg"), null);
  await cache.get("p1", "image/jpeg", URL1);
  assert.equal(state.downloads, 2);
});

test("tidying and clearing never throw, even when the folder cannot be read", async () => {
  const { io, state } = fakeIo();
  state.listFails = true;
  const cache = cacheOf(io);
  await cache.prune();
  await cache.clear();
});
