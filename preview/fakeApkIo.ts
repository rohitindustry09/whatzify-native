import type { ApkIo } from "../src/apkUpdate";

/** A pretend phone for the browser preview: the download takes about six seconds so the progress bar can be seen, and "install" does nothing. */
const SIZE = 78506713;
const STEPS = 12;
const TICK_MS = 500;

export const fakeApkIo: ApkIo = {
  async download(_url, _headers, onProgress) {
    for (let i = 1; i <= STEPS; i++) {
      await new Promise((resolve) => setTimeout(resolve, TICK_MS));
      onProgress(Math.round((SIZE * i) / STEPS), SIZE);
    }
    return { status: 200, uri: "file:///preview/whatzify-update.apk" };
  },
  sizeOf: async () => SIZE,
  remove: async () => undefined,
  install: async () => undefined,
};
