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

/** Who is answering this customer, in plain words. */
export function modeLabel(aiMode: string): string {
  if (aiMode === "ai") return "AI is replying";
  if (aiMode === "human") return "You are replying";
  return "AI is paused";
}
