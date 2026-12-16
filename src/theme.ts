import { Platform } from "react-native";
import { color } from "./ui/tokens";

/** The screens' original colour names, now drawn from Polaris. New code uses `ui/tokens` directly. */
export const colors = {
  paper: color.bg,
  card: color.bgSurface,
  ink: color.text,
  muted: color.textSecondary,
  line: color.border,
  accent: color.bgFillBrand,
  accentInk: color.textBrandOnBgFill,
  danger: color.textCritical,
  dangerSoft: color.bgSurfaceCritical,
  okSoft: color.bgSurfaceSuccess,
  warnSoft: color.bgSurfaceCaution,
} as const;

export const mono = Platform.select({ ios: "Menlo", default: "monospace" });

export const space = { s: 8, m: 16, l: 24, xl: 32 } as const;
