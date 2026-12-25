/**
 * Which "Needs you" banners you made small or closed. It only changes what this phone shows: the chat still counts as needing you, and the AI
 * stays exactly as it was. The choice belongs to one chat and one reason, so a new reason shows the banner again.
 */
export type BannerView = "open" | "small" | "closed";
export type BannerStorage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};
type Choice = { chat: string; reason: string; view: BannerView };

const KEY = "whatzify.banners";
/** The newest choices kept: together they stay well under the 2 KB the phone's secure storage is meant for. */
export const MAX_REMEMBERED = 80;

/** A short fingerprint (FNV-1a), so neither a customer's number nor their words are written down on the phone. */
function mark(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

const write = (choices: Choice[]) => choices.map((c) => `${c.chat}.${c.reason}.${c.view === "small" ? "s" : "c"}`).join(" ");
const read = (saved: string | null): Choice[] => (saved ?? "").split(" ").flatMap((entry): Choice[] => {
  const found = /^([a-z0-9]{1,7})\.([a-z0-9]{1,7})\.([sc])$/.exec(entry);
  return found ? [{ chat: found[1]!, reason: found[2]!, view: found[3] === "s" ? "small" : "closed" }] : [];
}).slice(0, MAX_REMEMBERED);

export type BannerMemory = ReturnType<typeof createBannerMemory>;

export function createBannerMemory(storage: BannerStorage) {
  let choices: Choice[] = []; // newest first
  let loading: Promise<void> | null = null;
  // Storage that fails is not worth an error on the screen: the choice then lasts until the app closes.
  const ready = (): Promise<void> => (loading ??= storage.getItemAsync(KEY).then((saved) => { choices = read(saved); }).catch(() => undefined));
  const save = () => storage.setItemAsync(KEY, write(choices)).catch(() => undefined);

  return {
    ready,
    viewOf(waId: string, reason: string): BannerView {
      const mine = choices.find((c) => c.chat === mark(waId));
      return mine && mine.reason === mark(reason) ? mine.view : "open";
    },
    async choose(waId: string, reason: string, view: BannerView): Promise<void> {
      await ready();
      const others = choices.filter((c) => c.chat !== mark(waId));
      choices = view === "open" ? others : [{ chat: mark(waId), reason: mark(reason), view }, ...others].slice(0, MAX_REMEMBERED);
      await save();
    },
    /** The chat no longer needs you, so the next time it does, even for the same reason, is new. */
    async settled(waId: string): Promise<void> {
      await ready();
      if (!choices.some((c) => c.chat === mark(waId))) return;
      choices = choices.filter((c) => c.chat !== mark(waId));
      await save();
    },
    /** The phone was unlinked. */
    async forgetAll(): Promise<void> {
      await ready();
      choices = [];
      await storage.deleteItemAsync(KEY).catch(() => undefined);
    },
  };
}
