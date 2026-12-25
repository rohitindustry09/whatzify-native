import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PICTURE_BYTES, pictureProblem } from "./copiedPicture";
import { MAX_PHOTOS, PHOTO_TRIES, isAppCopy, preparePhotos, sendInOrder, sheetTitle, type EncodePhoto } from "./pickedPhotos";

const jpeg = (bytes: number) => Buffer.alloc(bytes, 7).toString("base64");
/** A pretend phone: how many bytes each photo takes at each try. Null: it cannot be opened. */
const phone = (photos: Record<string, number[] | null>) => {
  const seen: { uri: string; side: number; quality: number }[] = [];
  let running = 0;
  const encode: EncodePhoto = async (uri, { side, quality }) => {
    assert.equal(++running, 1, "one photo in memory at a time");
    await Promise.resolve();
    running--;
    const sizes = photos[uri];
    if (!sizes) throw new Error("cannot decode");
    const n = seen.filter((s) => s.uri === uri).length;
    seen.push({ uri, side, quality });
    return jpeg(sizes[Math.min(n, sizes.length - 1)]!);
  };
  return { encode, seen };
};

test("a normal photo is ready after one try, as a JPG the server accepts", async () => {
  const p = phone({ a: [900_000] });
  const r = await preparePhotos(["a"], p.encode);
  assert.equal(r.problem, null);
  assert.equal(r.photos.length, 1);
  assert.ok(r.photos[0]!.startsWith("data:image/jpeg;base64,"));
  assert.equal(pictureProblem(r.photos[0]!), null);
  assert.deepEqual(p.seen, [{ uri: "a", ...PHOTO_TRIES[0]! }]);
});

test("a photo that is still too large is made smaller again, until it fits the 5 MB limit", async () => {
  const p = phone({ big: [MAX_PICTURE_BYTES + 1, MAX_PICTURE_BYTES] });
  const r = await preparePhotos(["big"], p.encode);
  assert.equal(r.photos.length, 1);
  assert.equal(p.seen.length, 2);
  assert.ok(PHOTO_TRIES.every((t, i) => i === 0 || (t.side < PHOTO_TRIES[i - 1]!.side && t.quality <= PHOTO_TRIES[i - 1]!.quality)));
});

test("the photos you chose keep their order, and one that cannot be opened is skipped and mentioned", async () => {
  const p = phone({ a: [10], broken: null, c: [30] });
  const r = await preparePhotos(["a", "broken", "c"], p.encode);
  assert.deepEqual(r.photos.map((x) => x.length), [`data:image/jpeg;base64,${jpeg(10)}`, `data:image/jpeg;base64,${jpeg(30)}`].map((x) => x.length));
  assert.match(r.problem ?? "", /1 of the 3 photos/);
  const none = await preparePhotos(["broken"], p.encode);
  assert.deepEqual(none.photos, []);
  assert.match(none.problem ?? "", /could not be opened/);
});

test("more photos than fit in one go: the first ones are taken and you are told", async () => {
  const uris = Array.from({ length: MAX_PHOTOS + 2 }, (_, i) => `p${i}`);
  const p = phone(Object.fromEntries(uris.map((u) => [u, [10]])));
  const r = await preparePhotos(uris, p.encode);
  assert.equal(r.photos.length, MAX_PHOTOS);
  assert.match(r.problem ?? "", new RegExp(`${MAX_PHOTOS} photos at a time`));
});

test("photos go out one after another; the caption goes with the first only", async () => {
  const sent: [string, string][] = [];
  const left: string[][] = [];
  let running = 0;
  const done = await sendInOrder(["a", "b", "c"], "Our new idols", async (photo, caption) => {
    assert.equal(++running, 1, "never two at once");
    await Promise.resolve();
    running--; sent.push([photo, caption]); return true;
  }, (rest) => left.push(rest), () => false);
  assert.equal(done, true);
  assert.deepEqual(sent, [["a", "Our new idols"], ["b", ""], ["c", ""]]);
  assert.deepEqual(left, [["b", "c"], ["c"], []]);
});

test("when one fails it stops there and keeps the rest, so trying again never repeats a photo that was sent", async () => {
  const sent: string[] = [];
  let left = ["a", "b", "c"];
  const flaky = async (photo: string) => { if (photo === "b" && !sent.includes("retry")) { sent.push("retry"); return false; } sent.push(photo); return true; };
  assert.equal(await sendInOrder(left, "", flaky, (rest) => { left = rest; }, () => false), false);
  assert.deepEqual(left, ["b", "c"]);
  assert.equal(await sendInOrder(left, "", flaky, (rest) => { left = rest; }, () => false), true);
  assert.deepEqual(sent, ["a", "retry", "b", "c"]);
});

test("closing the preview stops the photos that have not gone out yet", async () => {
  const sent: string[] = [];
  let closed = false;
  assert.equal(await sendInOrder(["a", "b"], "", async (p) => { sent.push(p); closed = true; return true; }, () => undefined, () => closed), false);
  assert.deepEqual(sent, ["a"]);
});

test("only the app's own temporary copies are ever deleted, never a photo in your gallery", () => {
  const cache = "file:///data/user/0/com.example.app/cache/";
  assert.equal(isAppCopy(`${cache}ImagePicker/1.jpeg`, cache), true);
  for (const uri of ["file:///storage/emulated/0/DCIM/Camera/1.jpg", "content://media/external/images/1", `${cache}../files/keep.jpg`, `${cache}%2e%2e/keep.jpg`, "blob:http://localhost/1", "", cache]) assert.equal(isAppCopy(uri, cache), false, uri);
  assert.equal(isAppCopy("file:///anything", ""), false);
});

test("the title says how many photos there are, which one is going out, and how many are left after a failure", () => {
  assert.equal(sheetTitle({ left: 1, total: 1, sending: false }), "Send photo");
  assert.equal(sheetTitle({ left: 1, total: 1, sending: true }), "Sending…");
  assert.equal(sheetTitle({ left: 3, total: 3, sending: false }), "Send 3 photos");
  assert.equal(sheetTitle({ left: 3, total: 3, sending: true }), "Sending 1 of 3…");
  assert.equal(sheetTitle({ left: 1, total: 3, sending: true }), "Sending 3 of 3…");
  assert.equal(sheetTitle({ left: 2, total: 3, sending: false }), "2 of 3 not sent yet");
});
