import type { Tone } from "../pageFormat";
import type { IconName } from "./iconPaths.generated";
import { color } from "./tokens";

export type BadgeTone = "neutral" | "success" | "attention" | "warning" | "critical" | "info";
export type BannerTone = "info" | "success" | "warning" | "critical";

/** The page-level tones used by the screens, as Polaris badge tones. */
export const badgeToneOf = (tone: Tone): BadgeTone => (tone === "ok" ? "success" : tone === "warn" ? "attention" : tone === "bad" ? "critical" : tone === "info" ? "info" : "neutral");

export const BADGE_COLORS: Record<BadgeTone, { bg: string; ink: string }> = {
  neutral: { bg: color.bgFillTransparentSecondary, ink: color.text },
  success: { bg: color.bgFillSuccessSecondary, ink: color.textSuccess },
  attention: { bg: color.bgFillCautionSecondary, ink: color.textCaution },
  warning: { bg: color.bgFillWarningSecondary, ink: color.textWarning },
  critical: { bg: color.bgFillCriticalSecondary, ink: color.textCritical },
  info: { bg: color.bgFillInfoSecondary, ink: color.textInfo },
};

export const BANNER_STYLES: Record<BannerTone, { bg: string; border: string; icon: string; ink: string; iconName: IconName }> = {
  info: { bg: color.bgSurfaceInfo, border: color.borderInfo, icon: color.iconInfo, ink: color.textInfo, iconName: "info" },
  success: { bg: color.bgSurfaceSuccess, border: color.borderSuccess, icon: color.iconSuccess, ink: color.textSuccess, iconName: "checkCircle" },
  warning: { bg: color.bgSurfaceWarning, border: color.borderWarning, icon: color.iconWarning, ink: color.textWarning, iconName: "alertTriangle" },
  critical: { bg: color.bgSurfaceCritical, border: color.borderCritical, icon: color.iconCritical, ink: color.textCritical, iconName: "alertDiamond" },
};

/** The banner tone for a page-level tone ("plain" is a note, shown as information). */
export const bannerToneOf = (tone: Tone): BannerTone => (tone === "ok" ? "success" : tone === "warn" ? "warning" : tone === "bad" ? "critical" : "info");
