import type { ApkIo } from "../src/apkUpdate";

/**
 * A pretend phone for the browser preview, so the whole update can be watched without a device: about two seconds of "connecting",
 * then a download of about eight seconds that reports bytes many times a second (like a real one), one stall in the middle, and a
 * short wait while the installer "opens". Nothing is really installed.
 */
const SIZE = 78506713;
const CONNECT_MS = 2000;
const CHUNKS = 400;
const CHUNK_MS = 20;
const STALL_AT = 220; // a pause here shows the "waiting for the connection" line
const STALL_MS = 9000;
const INSTALLER_MS = 1800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const fakeApkIo: ApkIo = {
  async download(_url, _headers, onProgress) {
    await wait(CONNECT_MS);
    for (let i = 1; i <= CHUNKS; i++) {
      if (i === STALL_AT) await wait(STALL_MS);
      await wait(CHUNK_MS);
      onProgress(Math.round((SIZE * i) / CHUNKS), SIZE);
    }
    return { status: 200, uri: "file:///preview/whatzify-update.apk" };
  },
  sizeOf: async () => SIZE,
  remove: async () => undefined,
  install: async () => { await wait(INSTALLER_MS); },
};
