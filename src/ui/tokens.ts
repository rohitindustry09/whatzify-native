import { polarisColor, polarisRadius, polarisSpace, polarisText } from "./polaris.generated";

export { polarisText as type, polarisSpace as space, polarisRadius as radius };
export type TextVariant = keyof typeof polarisText;

/** Polaris's colours, plus the few Whatzify colours its Shopify pages use for a conversation, so a chat looks the same on both. */
export const color = {
  ...polarisColor,
  bubbleMine: "#D9FDD3", // --wz-green-soft in the Shopify app's whatzify.css
  bubbleNote: polarisColor.bgSurfaceCaution,
  bubbleFailed: polarisColor.bgSurfaceCritical,
  backdrop: "rgba(0, 0, 0, 0.4)", // the dimmed area behind a sheet
} as const;

export type TextTone = "default" | "subdued" | "disabled" | "success" | "critical" | "warning" | "info" | "link" | "inverse";

export const textColor: Record<TextTone, string> = {
  default: color.text,
  subdued: color.textSecondary,
  disabled: color.textDisabled,
  success: color.textSuccess,
  critical: color.textCritical,
  warning: color.textWarning,
  info: color.textInfo,
  link: color.textLink,
  inverse: color.textBrandOnBgFill,
};

/** The smallest height of anything you tap. */
export const TOUCH = 44;
export const HAIRLINE = 1;
