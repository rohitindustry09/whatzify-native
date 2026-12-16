import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";
import type { ApkIo } from "./apkUpdate";
import { watchStall } from "./stall";

const FILE = () => `${FileSystem.cacheDirectory ?? ""}whatzify-update.apk`;
const APK_TYPE = "application/vnd.android.package-archive";
const GRANT_READ = 1; // Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read our file
const STALL_MS = 60_000; // no bytes for this long means the connection is dead, so the download is given up and "Try again" appears

/** The real phone side of an update: files in the app's cache folder and Android's package installer. Needs a build, not Expo Go. */
const realIo: ApkIo = {
  async download(url, headers, onProgress) {
    await FileSystem.deleteAsync(FILE(), { idempotent: true });
    const guard: { current: ReturnType<typeof watchStall> | null } = { current: null };
    const task = FileSystem.createDownloadResumable(url, FILE(), { headers }, (p) => { guard.current?.touch(); onProgress(p.totalBytesWritten, p.totalBytesExpectedToWrite); });
    const stalled = new Promise<never>((_, reject) => {
      guard.current = watchStall(STALL_MS, () => { void task.pauseAsync().catch(() => undefined); reject(new Error("stalled")); });
    });
    try {
      const done = await Promise.race([task.downloadAsync(), stalled]);
      return { status: done?.status ?? 0, uri: done?.uri ?? FILE() };
    } finally {
      guard.current?.stop();
    }
  },
  async sizeOf(uri) {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists ? info.size : null;
  },
  async remove(uri) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  },
  async install(uri) {
    const contentUri = await FileSystem.getContentUriAsync(uri); // the installer cannot read file:// paths, only a content:// address we grant
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", { data: contentUri, flags: GRANT_READ, type: APK_TYPE });
  },
};

/** Held in one place so the browser preview can swap in a pretend phone and show the whole flow without a device. */
export const apkIo: { current: ApkIo } = { current: realIo };
