import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_REMEMBERED, createBannerMemory, type BannerStorage } from "./bannerMemory";

const storage = (start: string | null = null) => {
  const box = { value: start, writes: 0 };
  const io: BannerStorage = {
    getItemAsync: async () => box.value,
    setItemAsync: async (_key, value) => { box.value = value; box.writes++; },
    deleteItemAsync: async () => { box.value = null; },
  };
  return { box, io };
};
const PHOTO = "Customer sent a photo, video, voice note or file";

test("a chat you have not touched shows its banner in full", async () => {
  const memory = createBannerMemory(storage().io);
  await memory.ready();
  assert.equal(memory.viewOf("919800000001", PHOTO), "open");
});

test("minimised and closed are remembered for that chat only, also after the app is opened again", async () => {
  const { box, io } = storage();
  const memory = createBannerMemory(io);
  await memory.ready();
  await memory.choose("919800000001", PHOTO, "small");
  await memory.choose("919800000002", PHOTO, "closed");
  const later = createBannerMemory(storage(box.value).io);
  await later.ready();
  assert.equal(later.viewOf("919800000001", PHOTO), "small");
  assert.equal(later.viewOf("919800000002", PHOTO), "closed");
  assert.equal(later.viewOf("919800000003", PHOTO), "open");
});

test("a new reason shows the banner again", async () => {
  const memory = createBannerMemory(storage().io);
  await memory.choose("919800000001", PHOTO, "closed");
  assert.equal(memory.viewOf("919800000001", "Asked for a refund"), "open");
});

test("once the chat no longer needs you, the same reason later counts as new", async () => {
  const memory = createBannerMemory(storage().io);
  await memory.choose("919800000001", PHOTO, "closed");
  await memory.settled("919800000001");
  assert.equal(memory.viewOf("919800000001", PHOTO), "open");
});

test("a chat that never had a choice writes nothing when it is settled", async () => {
  const { box, io } = storage();
  await createBannerMemory(io).settled("919800000001");
  assert.equal(box.writes, 0);
});

test("neither the customer's number nor their words are stored on the phone", async () => {
  const { box, io } = storage();
  await createBannerMemory(io).choose("919800000001", "My address is 12 Lake Road", "closed");
  assert.ok(box.value && !/9198|0000001|Lake|address/i.test(box.value));
});

test("only the newest choices are kept, small enough for the phone's secure storage", async () => {
  const { box, io } = storage();
  const memory = createBannerMemory(io);
  for (let i = 0; i <= MAX_REMEMBERED; i++) await memory.choose(`91980000${String(i).padStart(4, "0")}`, PHOTO, "closed");
  assert.equal(memory.viewOf("919800000000", PHOTO), "open", "the oldest one is forgotten");
  assert.equal(memory.viewOf(`91980000${String(MAX_REMEMBERED).padStart(4, "0")}`, PHOTO), "closed");
  assert.ok(box.value!.length < 2048);
});

test("storage that is damaged or missing never stops the chat from opening", async () => {
  const damaged = createBannerMemory(storage("{not json").io);
  await damaged.ready();
  assert.equal(damaged.viewOf("919800000001", PHOTO), "open");
  const broken = createBannerMemory({ getItemAsync: async () => { throw new Error("no storage"); }, setItemAsync: async () => { throw new Error("no storage"); }, deleteItemAsync: async () => { throw new Error("no storage"); } });
  await broken.choose("919800000001", PHOTO, "small");
  assert.equal(broken.viewOf("919800000001", PHOTO), "small", "it still works until the app closes");
  await broken.forgetAll();
});

test("unlinking the phone forgets every choice", async () => {
  const { box, io } = storage();
  const memory = createBannerMemory(io);
  await memory.choose("919800000001", PHOTO, "closed");
  await memory.forgetAll();
  assert.equal(box.value, null);
  assert.equal(memory.viewOf("919800000001", PHOTO), "open");
});
