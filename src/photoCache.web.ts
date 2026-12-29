import type { PhotoCache } from "./mediaCache";

const known = new Map<string, string>();

/** On a computer the program's own browser keeps the photos it has shown, so this only remembers which address each photo had. */
const browserCache: PhotoCache = {
  peek: (id) => known.get(id) ?? null,
  async get(id, _mime, url) { known.set(id, url); return url; },
  async forget(id) { known.delete(id); },
  prune: async () => undefined,
  async clear() { known.clear(); },
};

/** Held in one place so the browser preview can swap in a pretend one. */
export const photoCache: { current: PhotoCache } = { current: browserCache };
