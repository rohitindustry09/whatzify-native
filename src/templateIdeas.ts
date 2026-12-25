import { suggestErrorLine, type SuggestFailure } from "./suggest";

/**
 * The Suggest button under an automatic message: the AI words it three ways for this store. Pure rules and wording, so each case can be
 * tested. Nothing here saves or sends: an idea only fills the box, and you still press Save.
 */
export type IdeaKind = "order_confirmation" | "order_shipped" | "cart" | "welcome" | "details";
export type TemplateIdea = { style: string; text: string };
export type IdeasAsk = { kind: IdeaKind; current: string; avoid: string[] };

/** The server gives up after 85 seconds; the phone waits a little longer so it hears the server's own answer. */
export const IDEAS_WAIT_MS = 95_000;
const REMEMBER = 6; // the last two rounds of three

export const rememberShown = (shown: readonly string[], ideas: readonly TemplateIdea[]): string[] => [...shown, ...ideas.map((i) => i.text)].slice(-REMEMBER);

/** One plain sentence for each way asking for ideas can fail. */
export function ideasErrorLine(reason: SuggestFailure | "invalid_code"): string {
  switch (reason) {
    case "busy": return "Ideas are already being written. One moment.";
    case "rate_limited": return "That is a lot of ideas at once. Wait a minute and try again.";
    case "unavailable": return "The AI could not write good ideas just now. Try again in a moment.";
    case "not_found": return "The server does not have this feature yet. Update it first, then try again.";
    default: return suggestErrorLine(reason);
  }
}
