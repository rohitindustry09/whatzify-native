import { stripWhatsapp } from "./whatsappFormat";

/**
 * The chats left out of auto-resume: once you have replied in one of them, the AI never takes it over again. Pure helpers for choosing
 * them in a popup (what a row says, what is ticked, what is sent to the server), so each case can be tested.
 */
export type PickChat = { waId: string; name: string; /** the digits of the number; empty when WhatsApp hides it */ phone: string; preview: string; at?: string | null };

export const PAGE = 100; // how many chats the server sends at once
export const MOST_CHATS = 1000; // the most it sends in one answer
const HIDDEN = "Number hidden by WhatsApp";

/** A number the way people read it: Indian ones are spaced, others keep their digits. */
export function numberLabel(phone: string): string {
  if (!phone) return HIDDEN;
  const indian = /^91(\d{5})(\d{5})$/.exec(phone);
  return indian ? `+91 ${indian[1]} ${indian[2]}` : `+${phone}`;
}

/** WhatsApp gave no name, so the server used the number as the name. */
const nameless = (c: PickChat): boolean => c.phone !== "" && c.name === `+${c.phone}`;

export const rowTitle = (c: PickChat): string => (nameless(c) ? numberLabel(c.phone) : c.name);

/** The quieter line of a row: the number (unless it is already the title) and the last message. */
export function rowLine(c: PickChat): string {
  const said = stripWhatsapp(c.preview);
  if (nameless(c)) return said || "No messages yet";
  return [numberLabel(c.phone), said].filter(Boolean).join(" · ");
}

export function toggleChat(chosen: ReadonlySet<string>, waId: string): ReadonlySet<string> {
  return chosen.has(waId) ? new Set([...chosen].filter((id) => id !== waId)) : new Set([...chosen, waId]);
}

export type ExceptChanges = { add: string[]; remove: string[] };

/** What to change on the server. Only the difference is sent, so a choice made on another device meanwhile is kept. */
export function exceptChanges(saved: readonly string[], chosen: ReadonlySet<string>): ExceptChanges {
  const before = new Set(saved);
  return { add: [...chosen].filter((id) => !before.has(id)), remove: saved.filter((id) => !chosen.has(id)) };
}

export const hasChanges = (c: ExceptChanges): boolean => c.add.length + c.remove.length > 0;

/** The text fields the server reads, the same names the Shopify page uses. */
export const exceptFields = (c: ExceptChanges): Record<string, string> => ({ intent: "resume_except", add: c.add.join(","), remove: c.remove.join(",") });

/** The ticked chats by name, narrowed to a name or a number. */
export function chosenChats(known: ReadonlyMap<string, PickChat>, chosen: ReadonlySet<string>, query: string): PickChat[] {
  const words = query.trim().toLowerCase();
  const digits = words.replace(/\D/g, "");
  const typedNumber = digits !== "" && /^[+\d\s()-]+$/.test(words);
  const all = [...chosen].map((id) => known.get(id)).filter((c): c is PickChat => c !== undefined);
  const found = words === "" || words === "+" ? all : all.filter((c) => c.name.toLowerCase().includes(words) || (typedNumber && c.phone.includes(digits)));
  return [...found].sort((a, b) => rowTitle(a).localeCompare(rowTitle(b), "en", { sensitivity: "base" }));
}

/** How many chats to ask for next when the end of the list is reached, or null when there is nothing more to get. */
export function nextLimit(limit: number, shown: number, total: number): number | null {
  if (shown >= total || shown < limit || limit >= MOST_CHATS) return null;
  return Math.min(MOST_CHATS, limit + PAGE);
}

export const exceptCount = (n: number): string => (n === 0 ? "None chosen" : `${n} ${n === 1 ? "chat" : "chats"} chosen`);
