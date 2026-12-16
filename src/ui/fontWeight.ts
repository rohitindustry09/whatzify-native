/**
 * Polaris sets type in Inter at weights 450, 550, 650 and 700. The phone ships Inter's four static weights, and a
 * React Native custom font is chosen by family name, not by `fontWeight`, so every weight maps to one family here.
 */
export type Weight = "regular" | "medium" | "semibold" | "bold";

export const FONT_FAMILY: Record<Weight, string> = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
};

const REGULAR_BELOW = 500;
const MEDIUM_BELOW = 600;
const SEMIBOLD_BELOW = 700;

/** The Inter weight for a number (450, 650) or for React Native's string weights ("bold", "600"). Anything unreadable is regular. */
export function weightOf(value: unknown): Weight {
  const n = typeof value === "number" ? value : value === "bold" ? 700 : value === "normal" ? 400 : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(n) || n < REGULAR_BELOW) return "regular";
  if (n < MEDIUM_BELOW) return "medium";
  return n < SEMIBOLD_BELOW ? "semibold" : "bold";
}
