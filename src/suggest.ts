/**
 * The sparkle button in a chat: the AI drafts a reply for you to read, edit and send. Pure wording and rules, so each case can be tested.
 * Nothing here sends anything. The draft only goes into the text box when you tap "Use this reply".
 */

/** The server gives up on the AI after 60 seconds; the phone waits a little longer so it hears the server's own answer. */
export const SUGGEST_WAIT_MS = 70_000;

export type SuggestFailure = "network" | "server" | "rate_limited" | "unauthorized" | "not_found" | "nothing_to_answer" | "too_slow" | "busy" | "unavailable";

/** Is the sparkle offered? Only in the reply tab, in an open chat, when nothing else is running. */
export function canSuggest(mode: "reply" | "note", contact: { blocked: boolean; optedOut: boolean } | null, busy: boolean): boolean {
  return mode === "reply" && contact !== null && !contact.blocked && !contact.optedOut && !busy;
}

/** One plain sentence for each way a suggestion can fail. */
export function suggestErrorLine(reason: SuggestFailure | "invalid_code"): string {
  switch (reason) {
    case "network": return "No connection. Check your internet and try again.";
    case "nothing_to_answer": return "There is no customer message to answer yet.";
    case "too_slow": return "The AI took too long. Try again in a moment.";
    case "busy": return "One moment, a suggestion is already being made.";
    case "rate_limited": return "Too many suggestions at once. Wait a moment and try again.";
    case "unavailable": return "The AI is not available right now. Try again in a moment.";
    case "not_found": return "This conversation is no longer there.";
    default: return "Something went wrong. Try again.";
  }
}

/** The words above the tray: a drafted reply, or follow-ups to pick from when the shop already had the last word. */
export function suggestHeadline(kind: "reply" | "options"): { title: string; hint: string } {
  return kind === "reply"
    ? { title: "AI suggested reply", hint: "Not sent yet" }
    : { title: "Nothing new to answer", hint: "Pick a follow-up. Nothing is sent until you press Send." };
}
