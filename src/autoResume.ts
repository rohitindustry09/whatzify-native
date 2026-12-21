/**
 * Auto-resume: after you reply in a chat the AI normally stays quiet. With this on, it answers plain store questions again once you have
 * been quiet for a while. Pure helpers for the switch's wording and what is sent to the server, so each case can be tested.
 */
export const MIN_RESUME_MINUTES = 5;
export const MAX_RESUME_MINUTES = 1440;

/** The minutes typed into the box, or null when it is not a whole number in the allowed range. */
export function resumeMinutesFrom(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= MIN_RESUME_MINUTES && n <= MAX_RESUME_MINUTES ? n : null;
}

/** The text fields the server reads, the same names the Shopify page's form uses. */
export function resumeFields(on: boolean, minutes: number): Record<string, string> {
  return { intent: "resume", autoResume: on ? "true" : "false", autoResumeMinutes: String(minutes) };
}

/** One line under the switch. */
export function resumeHint(on: boolean, minutes: number): string {
  if (!on) return "Off: once you reply in a chat, the AI stays quiet in it.";
  return `On: the AI answers store questions again ${minutes} ${minutes === 1 ? "minute" : "minutes"} after you last replied.`;
}
