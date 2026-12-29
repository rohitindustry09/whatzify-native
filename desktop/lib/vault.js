const fs = require("node:fs/promises");
const path = require("node:path");

const NAME = /^whatzify\.[a-z]{1,40}$/;
const MAX_CHARS = 100_000;

/**
 * Keeps the sign-in and small settings, encrypted with the computer's own protection (Windows account or Mac Keychain).
 * Nothing is saved when that protection is missing, so a sign-in never lies on the disk as plain text.
 */
function createVault({ file, safe }) {
  let last = Promise.resolve(); // one change after another, so two saves at the same moment cannot undo each other

  const read = async () => {
    try {
      const saved = JSON.parse(await fs.readFile(file, "utf8"));
      return typeof saved === "object" && saved !== null && !Array.isArray(saved) ? saved : {};
    } catch {
      return {}; // not there yet, or damaged: start again
    }
  };
  const write = async (values) => {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(`${file}.new`, JSON.stringify(values), { mode: 0o600 });
    await fs.rename(`${file}.new`, file); // the old file stays whole until the new one is
  };
  const inTurn = (work) => {
    const done = last.then(work);
    last = done.catch(() => undefined);
    return done;
  };
  const seal = async (value) => (await safe.encryptStringAsync(value)).toString("base64");
  const check = (name) => { if (typeof name !== "string" || !NAME.test(name)) throw new Error("Not a name this app keeps."); };

  return {
    async get(name) {
      check(name);
      return inTurn(async () => {
        const values = await read();
        if (typeof values[name] !== "string") return null;
        try {
          const { result, shouldReEncrypt } = await safe.decryptStringAsync(Buffer.from(values[name], "base64"));
          if (shouldReEncrypt) await write({ ...values, [name]: await seal(result) });
          return result;
        } catch {
          return null; // saved by another user or computer
        }
      });
    },
    async set(name, value) {
      check(name);
      if (typeof value !== "string") throw new Error("Only text can be saved.");
      if (value.length > MAX_CHARS) throw new Error("That is too large to save.");
      if (!(await safe.isAsyncEncryptionAvailable())) throw new Error("This computer cannot protect the sign-in.");
      return inTurn(async () => write({ ...(await read()), [name]: await seal(value) }));
    },
    async remove(name) {
      check(name);
      return inTurn(async () => {
        const { [name]: gone, ...rest } = await read();
        if (gone !== undefined) await write(rest);
      });
    },
  };
}

module.exports = { createVault };
