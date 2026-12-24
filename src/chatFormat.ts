/** Small wording and date helpers for the chat screens. */

/** Today's messages show the time, older ones the day. Nothing (or something that is not a date) shows nothing. */
export function stampOf(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

/** Midnight at the start of the day `now` falls on, by this phone's own clock: where "today" begins for the Today tab. */
export const startOfToday = (now: Date): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate());

/** Who is answering this customer, in plain words. */
export function modeLabel(aiMode: string): string {
  if (aiMode === "ai") return "AI is replying";
  if (aiMode === "human") return "You are replying";
  return "AI is paused";
}

const CHAT_ADJECTIVE: Record<string, string> = { unread: "unread ", pinned: "pinned ", resolved: "resolved ", archived: "archived " };

/** The line under the Chats title: how many chats the selected tab (or the search) holds, in words. */
export function chatCountLabel(filter: string, total: number, shown: number, searching: boolean): string {
  const n = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const noun = n === 1 ? "chat" : "chats";
  const count = n === 0 ? "No" : String(n);
  let text: string;
  if (searching) text = n === 0 ? "No chats found" : `${n} ${noun} found`;
  else if (filter === "all") text = n === 0 ? "No chats yet" : `${n} ${noun}`;
  else if (filter === "human") text = `${count} ${noun} ${n === 1 ? "needs" : "need"} a person`;
  else if (filter === "ai") text = `${count} ${noun} handled by AI`;
  else if (filter === "today") text = `${count} ${noun} today`;
  else text = `${count} ${CHAT_ADJECTIVE[filter] ?? ""}${noun}`;
  // The server sends only the newest chats, so when there are more the line says so instead of hiding it.
  return n > shown && shown > 0 ? `${text} · latest ${shown} shown` : text;
}
