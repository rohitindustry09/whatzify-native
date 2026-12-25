import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { RichText, Text, color, radius, space } from "../ui";
import { previewText } from "../templatePreview";

const CHAT_BACKDROP = "#EFEAE2"; // WhatsApp's chat wallpaper tint
const SAMPLE_TIME = "10:42 am";

/** How a message will look in the customer's WhatsApp, drawn under the box where you write it. Updates as you type. */
export function WhatsAppPreview({ template, fallback, store, extra }: { template: string; fallback?: string; store: string; extra?: Record<string, string> }) {
  const filled = previewText(template.trim() ? template : fallback ?? "", store, extra);
  return (
    <View style={styles.wrap} accessibilityLabel="Preview of the message as it appears in WhatsApp">
      <Text variant="bodySm" weight="semibold" tone="subdued">Preview, as it appears in WhatsApp</Text>
      <WhatsAppBubble text={filled} />
      <Text variant="bodyXs" tone="subdued">A made-up customer, to show the shape. The real message uses each customer's own details.</Text>
    </View>
  );
}

/** One message on WhatsApp's chat background, with its formatting. */
export function WhatsAppBubble({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.backdrop, style]}>
      <View style={styles.bubble}>
        {text ? <RichText variant="bodyMd" style={styles.text}>{text}</RichText> : <Text variant="bodyMd" tone="subdued">Nothing to send yet.</Text>}
        <Text variant="bodyXs" tone="subdued" style={styles.time}>{SAMPLE_TIME}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.s150 },
  backdrop: { backgroundColor: CHAT_BACKDROP, borderRadius: radius.r300, padding: space.s300 },
  bubble: { alignSelf: "flex-start", maxWidth: "94%", backgroundColor: color.bubbleMine, borderRadius: radius.r300, borderBottomLeftRadius: radius.r100, paddingHorizontal: space.s300, paddingVertical: space.s200, gap: space.s050 },
  text: { color: "#111B21" },
  time: { alignSelf: "flex-end" },
});
