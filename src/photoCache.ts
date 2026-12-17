import * as FileSystem from "expo-file-system/legacy";
import { createPhotoCache, type CacheIo, type PhotoCache } from "./mediaCache";

const DIR = `${FileSystem.cacheDirectory ?? ""}whatzify-photos/`;

/** The real phone side of the photo cache: the app's own cache folder. Android may also empty it when the phone is short of space, which only means a photo downloads again. */
const realIo: CacheIo = {
  dir: DIR,
  async ensureDir() {
    const info = await FileSystem.getInfoAsync(DIR);
    if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
  },
  async exists(path) {
    return (await FileSystem.getInfoAsync(path)).exists;
  },
  async download(url, path) {
    return (await FileSystem.downloadAsync(url, path)).status;
  },
  async move(from, to) {
    await FileSystem.moveAsync({ from, to });
  },
  async remove(path) {
    await FileSystem.deleteAsync(path, { idempotent: true });
  },
  async list() {
    const names = await FileSystem.readDirectoryAsync(DIR);
    const entries = await Promise.all(names.map(async (name) => {
      const info = await FileSystem.getInfoAsync(DIR + name);
      return info.exists ? { name, size: info.size, modifiedAt: Math.round((info.modificationTime ?? 0) * 1000) } : null;
    }));
    return entries.flatMap((e) => (e ? [e] : []));
  },
};

/** Held in one place so the browser preview can swap in a pretend one that needs no phone folder. */
export const photoCache: { current: PhotoCache } = { current: createPhotoCache(realIo) };
