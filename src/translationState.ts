import type { FailureReason, TranslateResult } from "./api";
import type { TranslateFailure } from "./translate";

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
