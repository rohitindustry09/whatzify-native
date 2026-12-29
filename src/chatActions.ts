import { deviceWords } from "./desktop";
import type { ActResult, ChatContact, PhoneAction } from "./api";

/** What the person can do to a chat from the phone, and the words to show when it does not work. No screens in here, so it is easy to test. */
export const MAX_REPLY_CHARS = 1000; // the same limit as the server

export type MenuItem = {
  id: string;
  label: string;
  action: PhoneAction;
  selected?: boolean; // the current choice in a group of choices
  confirm?: string; // ask before doing it
};

const MODES = [
  { mode: "ai", label: "Let AI answer" },
  { mode: "paused", label: "Pause AI" },
  { mode: "human", label: "I'll answer myself" },
] as const;

/** The menu for one chat. Each item offers the opposite of the chat's current state and says exactly what it should end up as. */
export function menuFor(contact: ChatContact): MenuItem[] {
  const modes: MenuItem[] = MODES.map(({ mode, label }) => ({ id: `mode-${mode}`, label, action: { type: "mode", mode }, selected: contact.aiMode === mode }));
  return [
    ...modes,
    contact.status === "resolved"
      ? { id: "reopen", label: "Reopen", action: { type: "reopen" } }
      : { id: "resolve", label: "Mark as resolved", action: { type: "resolve" } },
    { id: "pin", label: contact.pinned ? "Unpin chat" : "Pin chat", action: { type: "pin", value: !contact.pinned } },
    { id: "archive", label: contact.archived ? "Unarchive" : "Archive", action: { type: "archive", value: !contact.archived } },
    { id: "unread", label: "Mark as unread", action: { type: "unread" } },
    contact.blocked
      ? { id: "unblock", label: "Unblock", action: { type: "block", value: false } }
      : { id: "block", label: "Block this customer", action: { type: "block", value: true }, confirm: "Blocked customers are hidden from your chat list and nothing is sent to them. You can unblock them later." },
  ];
}

/** Can this reply be sent right now? */
export function canSend(text: string, contact: ChatContact | null, busy: boolean): boolean {
  return !busy && contact !== null && !contact.blocked && text.trim().length > 0 && text.length <= MAX_REPLY_CHARS;
}

type Failed = Exclude<ActResult, { ok: true }>;

const CREATES = new Set<PhoneAction["type"]>(["send", "note", "resend"]); // actions that make something a repeat could duplicate
const UNSURE = "Could not confirm that went through. Tap again to retry: it will not be sent twice.";

/** Plain words for an action that did not work. A send that may have gone through says so, so it is not sent twice. */
export function actionNotice(result: Failed, kind: PhoneAction["type"]): string {
  switch (result.reason) {
    case "refused": return result.message;
    case "network": return CREATES.has(kind) ? UNSURE : "Cannot reach the server. Check your internet connection and try again.";
    case "rate_limited": return result.retryAfterSec ? `Too many actions. Wait ${result.retryAfterSec} seconds and try again.` : "Please wait a moment and try again.";
    case "not_found": return "This chat no longer exists.";
    case "unauthorized": return deviceWords("This phone was signed out. Link it again with a new code.");
    // A gateway error can hide a send that went through, so for these the safe answer is the same as for no connection.
    case "invalid_code": case "server": return CREATES.has(kind) ? UNSURE : "The server had a problem. Please try again in a moment.";
  }
}
