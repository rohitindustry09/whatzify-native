import { color } from "./tokens";

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "plain";
export type ButtonTone = "default" | "critical";
export type ButtonColors = { bg: string; ink: string; border: string };

const CLEAR = "transparent";

/** The colours of a Polaris button for its look, tone and state, so the rule can be read and tested without drawing anything. */
export function buttonColors(variant: ButtonVariant, tone: ButtonTone, state: { pressed: boolean; disabled: boolean }): ButtonColors {
  const critical = tone === "critical";
  const { pressed, disabled } = state;
  if (variant === "primary") {
    if (disabled) return { bg: color.bgFillDisabled, ink: color.textDisabled, border: CLEAR };
    if (critical) return { bg: color.bgFillCritical, ink: color.textCriticalOnBgFill, border: CLEAR };
    return { bg: pressed ? color.bgFillBrandActive : color.bgFillBrand, ink: color.textBrandOnBgFill, border: CLEAR };
  }
  const ink = disabled ? color.textDisabled : critical ? color.textCritical : variant === "plain" ? color.textLink : color.text;
  if (variant === "secondary") return { bg: pressed && !disabled ? color.bgSurfaceActive : color.bgSurface, ink, border: disabled ? color.borderSecondary : color.border };
  return { bg: pressed && !disabled && variant === "tertiary" ? color.bgFillTransparentSecondary : CLEAR, ink, border: CLEAR };
}
