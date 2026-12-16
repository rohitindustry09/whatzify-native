import { StyleSheet, Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from "react-native";
import { FONT_FAMILY, weightOf, type Weight } from "./fontWeight";
import { type as typeScale, textColor, type TextTone, type TextVariant } from "./tokens";

export type TextProps = NativeTextProps & {
  /** One of Polaris's type styles. Body medium unless said otherwise. */
  variant?: TextVariant;
  tone?: TextTone;
  /** Overrides the variant's weight. A `fontWeight` in `style` is understood too, so older styles keep working. */
  weight?: Weight;
};

/** React Native's Text set in Inter with Polaris's sizes, line heights and colours. */
export function Text({ variant = "bodyMd", tone = "default", weight, style, ...rest }: TextProps) {
  const base = typeScale[variant];
  const { fontWeight, ...override }: TextStyle = StyleSheet.flatten(style) ?? {};
  const family = FONT_FAMILY[weight ?? weightOf(fontWeight ?? base.weight)];
  // A style that sets its own size without a line height would be clipped by the variant's, so the variant's is dropped then.
  const lineHeight = override.fontSize === undefined ? { lineHeight: base.lineHeight } : {};
  return <NativeText {...rest} style={{ fontFamily: family, fontSize: base.fontSize, ...lineHeight, color: textColor[tone], ...override }} />;
}
