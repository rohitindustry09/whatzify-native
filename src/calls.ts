/** WhatsApp calls in a chat. The server writes the words ("Missed voice call", "2 min 14 s"), so both apps always say the same. */
export type ChatCall = { id: string; incoming: boolean; video: boolean; missed: boolean; title: string; detail: string; at: string };
export type ChatItem<M> = { key: string; message: M } | { key: string; call: ChatCall };

const text = (v: unknown): string => (typeof v === "string" ? v : "");

export function parseCall(v: unknown): ChatCall | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const id = text(o.id), title = text(o.title), at = text(o.at);
  if (!id || !title || Number.isNaN(Date.parse(at))) return null;
  return { id, incoming: o.incoming === true, video: o.video === true, missed: o.missed === true, title, detail: text(o.detail), at };
}

/** Messages and calls together, newest first (the chat's list is upside down). Both come in oldest first; messages keep their own order. */
export function newestFirst<M extends { id: string; createdAt: string }>(messages: readonly M[], calls: readonly ChatCall[]): ChatItem<M>[] {
  const items: ChatItem<M>[] = [];
  let next = 0;
  const callsUntil = (until: number) => {
    while (next < calls.length && Date.parse(calls[next]!.at) < until) { const call = calls[next++]!; items.push({ key: `call-${call.id}`, call }); }
  };
  for (const message of messages) {
    callsUntil(Date.parse(message.createdAt));
    items.push({ key: message.id, message });
  }
  callsUntil(Infinity);
  return items.reverse();
}

/** When a call was: the time today, the day and the time before that. */
export function callStampOf(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === now.toDateString() ? time : `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}
