const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createVault } = require("../lib/vault");

const flip = (text) => Buffer.from([...Buffer.from(text)].map((b) => b ^ 0x5a));
const keychain = (on = true, old = false) => ({
  isAsyncEncryptionAvailable: async () => on, encryptStringAsync: async (text) => flip(text),
  decryptStringAsync: async (data) => ({ result: Buffer.from([...data].map((b) => b ^ 0x5a)).toString(), shouldReEncrypt: old }),
});

const withFile = async (run) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wz-vault-"));
  try { await run(path.join(dir, "deep", "vault.json"), dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

test("a value comes back after a restart and is never written as plain text", () => withFile(async (file) => {
  const first = createVault({ file, safe: keychain() });
  assert.equal(await first.get("whatzify.session"), null);
  await first.set("whatzify.session", "wzm_secret");
  assert.equal(await createVault({ file, safe: keychain() }).get("whatzify.session"), "wzm_secret");
  assert.ok(!fs.readFileSync(file, "utf8").includes("wzm_secret"));
}));

test("removing one value keeps the others, and saves at the same moment do not lose each other", () => withFile(async (file) => {
  const vault = createVault({ file, safe: keychain() });
  await Promise.all([vault.set("whatzify.session", "a"), vault.set("whatzify.banners", "b"), vault.set("whatzify.alerts", "c")]);
  await vault.remove("whatzify.session");
  assert.deepEqual([await vault.get("whatzify.session"), await vault.get("whatzify.banners"), await vault.get("whatzify.alerts")], [null, "b", "c"]);
}));

test("without the computer's own encryption nothing is saved", () => withFile(async (file) => {
  const vault = createVault({ file, safe: keychain(false) });
  await assert.rejects(vault.set("whatzify.session", "a"), /cannot protect/);
  assert.equal(fs.existsSync(file), false);
  await vault.remove("whatzify.session"); // nothing to remove is fine
}));

test("only the app's own names and reasonable sizes are accepted", () => withFile(async (file) => {
  const vault = createVault({ file, safe: keychain() });
  for (const key of ["other", "__proto__", "whatzify.", "whatzify.a/b", 5, null]) await assert.rejects(vault.set(key, "x"), /name/);
  await assert.rejects(vault.set("whatzify.session", "x".repeat(200_000)), /large/);
  await assert.rejects(vault.set("whatzify.session", { a: 1 }), /text/);
}));

test("a damaged file reads as empty instead of stopping the app", () => withFile(async (file) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "{not json");
  const vault = createVault({ file, safe: keychain() });
  assert.equal(await vault.get("whatzify.session"), null);
  await vault.set("whatzify.session", "new");
  assert.equal(await vault.get("whatzify.session"), "new");
}));

test("a value another computer or user encrypted reads as missing", () => withFile(async (file) => {
  await createVault({ file, safe: keychain() }).set("whatzify.session", "a");
  const stranger = { ...keychain(), decryptStringAsync: async () => { throw new Error("wrong key"); } };
  assert.equal(await createVault({ file, safe: stranger }).get("whatzify.session"), null);
}));

test("a value protected with an old key is saved again with the new one", () => withFile(async (file) => {
  await createVault({ file, safe: keychain() }).set("whatzify.session", "a");
  let saves = 0;
  const renewed = { ...keychain(true, true), encryptStringAsync: async (text) => { saves++; return flip(text); } };
  assert.equal(await createVault({ file, safe: renewed }).get("whatzify.session"), "a");
  assert.equal(saves, 1);
}));
