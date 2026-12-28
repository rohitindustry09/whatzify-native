import type { FailureReason, TranslateResult } from "./api";
import { canTranslate, type TranslateFailure } from "./translate";

/** One message's translation while its chat is open. Never saved: closing the chat forgets all of it. */
export type TranslationState =
  | { status: "loading" }
  | { status: "done"; text: string; from: string; open: boolean }
  | { status: "error"; reason: TranslateFailure };

export type Tap = "start" | "hide" | "show" | "ignore";

/** What a tap on a message's translate button does, given where that message's translation is now. */
export function tapAction(state: TranslationState | undefined): Tap {
  if (!state || state.status === "error") return "start";
  if (state.status === "loading") return "ignore";
  return state.open ? "hide" : "show";
}

/** A failed result as one of the reasons the person is told about. Signing out is handled before this is reached. */
export function failureOf(reason: Exclude<TranslateResult, { ok: true }>["reason"] | FailureReason): TranslateFailure {
  switch (reason) {
    case "network": case "rate_limited": case "too_long": case "unavailable": return reason;
    default: return "server";
  }
}

// ---- the whole chat ----

export type Said = { id: string; text: string };
const MAX_CHARS = 3000; // the server's limit for one message

/** True when the chat holds at least one message that is probably not English, so the whole-chat button has something to do. */
export const chatNeedsTranslation = (chat: Said[]): boolean => chat.some((m) => canTranslate(m.text));

/** The next messages to translate, newest first. One that failed is left for a tap of its own. `chat` is oldest first. */
export function nextBatch(chat: Said[], states: Record<string, TranslationState>, size: number): Said[] {
  return [...chat].reverse().filter((m) => !states[m.id] && m.text.length <= MAX_CHARS && canTranslate(m.text)).slice(0, size);
}

/** Shows or hides every finished translation, and forgets the failures so they are tried again. Text that was English all along stays as it is. */
export function setAllOpen(states: Record<string, TranslationState>, open: boolean): Record<string, TranslationState> {
  return Object.fromEntries(Object.entries(states).filter(([, s]) => s.status !== "error").map(([id, s]) => [id, s.status === "done" && s.from.toLowerCase() !== "en" ? { ...s, open } : s]));
}
