import assert from "node:assert/strict";
import { test } from "node:test";
import { createSessionStore, type SecureStorage } from "./session";

const memory = (): SecureStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (key) => data.get(key) ?? null,
    setItemAsync: async (key, value) => { data.set(key, value); },
    deleteItemAsync: async (key) => { data.delete(key); },
  };
};

const SESSION = { token: "wzm_" + "A".repeat(43), shop: "s.myshopify.com", deviceId: "d1", deviceName: "My phone" };

test("a saved session comes back after the app restarts", async () => {
  const storage = memory();
  await createSessionStore(storage).save(SESSION);
  assert.deepEqual(await createSessionStore(storage).load(), SESSION);
});

test("clearing signs the phone out locally", async () => {
  const storage = memory();
  const store = createSessionStore(storage);
  await store.save(SESSION);
  await store.clear();
  assert.equal(await store.load(), null);
  assert.equal(storage.data.size, 0);
});

test("nothing saved means no session", async () => {
  assert.equal(await createSessionStore(memory()).load(), null);
});

test("damaged or foreign data is treated as no session, never as a crash", async () => {
  for (const junk of ["not json", "null", "[]", '{"token":42}', JSON.stringify({ ...SESSION, token: "abc" }), JSON.stringify({ ...SESSION, shop: "" })]) {
    const storage = memory();
    storage.data.set("whatzify.session", junk);
    assert.equal(await createSessionStore(storage).load(), null, `accepted ${junk}`);
  }
});

test("a storage that fails to read is treated as no session", async () => {
  const broken: SecureStorage = { getItemAsync: async () => { throw new Error("keychain locked"); }, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
  assert.equal(await createSessionStore(broken).load(), null);
});
