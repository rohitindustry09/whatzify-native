/**
 * Customer photos kept on the phone after the first view, so opening a chat again shows them at once and the server is not asked twice.
 * A photo is saved under its own id, never its link: the link is signed and changes every few hours, the photo's id never does.
 * The folder is the app's private cache folder. It is tidied when the app opens (nothing older than a month, nothing past a size limit)
 * and emptied when the phone is unlinked. Nothing here touches the phone directly: the real file access is passed in (see photoCache.ts).
 */
export type CacheEntry = { name: string; size: number; modifiedAt: number };

export type CacheIo = {
  /** The folder's address, ending with a slash. */
  dir: string;
  ensureDir: () => Promise<void>;
  exists: (path: string) => Promise<boolean>;
  /** Saves the link's file at path and gives the HTTP status. Throws when there is no connection. */
  download: (url: string, path: string) => Promise<number>;
  move: (from: string, to: string) => Promise<void>;
  remove: (path: string) => Promise<void>;
  list: () => Promise<CacheEntry[]>;
};

export type PhotoCache = {
  /** The saved copy's address when this run already knows it, otherwise null. Instant, so a chat that reopens does not flash empty. */
  peek: (id: string, mime: string) => string | null;
  /** The saved copy's address, downloading it first when there is none yet. Null when it could not be had. */
  get: (id: string, mime: string, url: string) => Promise<string | null>;
  /** Throws a saved copy away (for example one that cannot be shown), so the next get downloads it again. */
  forget: (id: string, mime: string) => Promise<void>;
  prune: () => Promise<void>;
  clear: () => Promise<void>;
};

export const MAX_CACHE_BYTES = 150 * 1024 * 1024;
export const MAX_CACHE_AGE_MS = 30 * 24 * 3_600_000;
const STALE_PART_MS = 3_600_000;
const PART = ".part";
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const ENDING: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** The saved file's name, or null for an id that is not plain letters, digits, dashes and underscores (so it can never name another folder). */
const fileNameOf = (id: string, mime: string): string | null => (SAFE_ID.test(id) ? `${id}.${ENDING[mime] ?? "img"}` : null);

export function createPhotoCache(io: CacheIo, opts: { maxBytes?: number; maxAgeMs?: number; now?: () => number } = {}): PhotoCache {
  const maxBytes = opts.maxBytes ?? MAX_CACHE_BYTES;
  const maxAgeMs = opts.maxAgeMs ?? MAX_CACHE_AGE_MS;
  const now = opts.now ?? Date.now;
  const known = new Map<string, string>();
  const pending = new Map<string, Promise<string | null>>();
  let generation = 0; // raised when the cache is emptied, so a download still running then does not save a photo afterwards

  const removeQuietly = (path: string): Promise<void> => io.remove(path).catch(() => undefined);

  async function fetchOne(name: string, url: string): Promise<string | null> {
    const path = io.dir + name;
    const part = path + PART;
    try {
      await io.ensureDir();
      if (await io.exists(path)) return path;
      let status = 0;
      try {
        status = await io.download(url, part);
      } catch {
        await removeQuietly(part);
        return null;
      }
      if (status !== 200) {
        await removeQuietly(part);
        return null;
      }
      await io.move(part, path); // only a finished download gets the real name, so a half photo is never shown
      return path;
    } catch {
      await removeQuietly(part);
      return null;
    }
  }

  return {
    peek: (id, mime) => {
      const name = fileNameOf(id, mime);
      return name ? known.get(name) ?? null : null;
    },

    async get(id, mime, url) {
      const name = fileNameOf(id, mime);
      if (!name) return null;
      const have = known.get(name);
      if (have) return have;
      const running = pending.get(name);
      if (running) return running;
      const gen = generation;
      const job = fetchOne(name, url).then(async (path) => {
        if (path && gen !== generation) { await removeQuietly(path); return null; }
        if (path) known.set(name, path);
        return path;
      }).finally(() => { pending.delete(name); });
      pending.set(name, job);
      return job;
    },

    async forget(id, mime) {
      const name = fileNameOf(id, mime);
      if (!name) return;
      known.delete(name);
      await removeQuietly(io.dir + name);
    },

    async prune() {
      try {
        const entries = await io.list();
        const t = now();
        const keep: CacheEntry[] = [];
        const drop = async (e: CacheEntry) => { known.delete(e.name); await removeQuietly(io.dir + e.name); };
        for (const e of entries) {
          if (e.name.endsWith(PART)) { if (t - e.modifiedAt > STALE_PART_MS) await drop(e); continue; }
          if (t - e.modifiedAt > maxAgeMs) await drop(e);
          else keep.push(e);
        }
        let total = keep.reduce((sum, e) => sum + e.size, 0);
        for (const e of keep.sort((a, b) => a.modifiedAt - b.modifiedAt)) {
          if (total <= maxBytes) break;
          await drop(e);
          total -= e.size;
        }
      } catch {
        // tidying is a nicety: when the folder cannot be read, the next start tries again
      }
    },

    async clear() {
      generation += 1;
      known.clear();
      try {
        for (const e of await io.list()) await removeQuietly(io.dir + e.name);
      } catch {
        // nothing more can be done from here; the files are only a cache and the next tidy-up removes what is old
      }
    },
  };
}
