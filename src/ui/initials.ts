import { BADGE_COLORS, type BadgeTone } from "./tones";

const TONES: readonly BadgeTone[] = ["info", "success", "attention", "warning", "critical", "neutral"];
const MAX_INITIALS = 2;

/** One or two capital letters for a person's name, or null when the name is a phone number or has no letters (the avatar then shows a person). */
export function initialsOf(name: string): string | null {
  const words = name.trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  if (words.length === 0) return null;
  return words.slice(0, MAX_INITIALS).map((w) => w.charAt(0).toLocaleUpperCase()).join("");
}

/** The same name always gets the same colour, so a customer is easy to spot in a list. */
export function avatarColors(name: string): { bg: string; ink: string } {
  let sum = 0;
  for (const ch of name) sum = (sum + (ch.codePointAt(0) ?? 0)) % 9973;
  return BADGE_COLORS[TONES[sum % TONES.length] ?? "neutral"];
}
