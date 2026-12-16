import { useMemo } from "react";
import { Platform, Text as NativeText, type TextStyle } from "react-native";
import { parseWhatsapp, type Span } from "../whatsappFormat";
import { FONT_FAMILY } from "./fontWeight";
import { Text, type TextProps } from "./Text";
import { color } from "./tokens";

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** How one run looks. Inter ships as separate weights, so bold picks the bold family instead of a weight. */
function styleOf(span: Span): TextStyle | undefined {
  if (!span.bold && !span.italic && !span.strike && !span.code) return undefined;
  return {
    ...(span.bold ? { fontFamily: FONT_FAMILY.bold } : null),
    ...(span.italic ? { fontStyle: "italic" as const } : null),
    ...(span.strike ? { textDecorationLine: "line-through" as const } : null),
    ...(span.code ? { fontFamily: MONO, backgroundColor: color.bgFillTransparentSecondary } : null),
  };
}

/** A message the way WhatsApp shows it: *bold*, _italic_, ~strike~ and `code` become styled words and the marks disappear. */
export function RichText({ children, ...rest }: Omit<TextProps, "children"> & { children: string }) {
  const spans = useMemo(() => parseWhatsapp(children), [children]);
  return (
    <Text {...rest}>
      {spans.map((span, index) => {
        const style = styleOf(span);
        return style ? <NativeText key={index} style={style}>{span.text}</NativeText> : span.text;
      })}
    </Text>
  );
}

