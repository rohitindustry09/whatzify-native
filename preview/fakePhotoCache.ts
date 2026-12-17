import type { PhotoCache } from "../src/mediaCache";

/** A pretend photo cache for the browser preview (a browser has no phone folder): the first view takes a moment, every later one is instant. */
const seen = new Map<string, string>();
const FIRST_VIEW_MS = 700;

export const fakePhotoCache: PhotoCache = {
  peek: (id) => seen.get(id) ?? null,
  async get(id, _mime, url) {
    await new Promise((resolve) => setTimeout(resolve, FIRST_VIEW_MS));
    seen.set(id, url);
    return url;
  },
  forget: async (id) => { seen.delete(id); },
  prune: async () => undefined,
  clear: async () => { seen.clear(); },
};
