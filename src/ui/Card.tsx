import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

/** A Polaris card: a white surface with rounded corners and a hairline edge, sitting on the grey page. */
export function Card({ children, padded = true, style }: { children: ReactNode; padded?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

/** The small heading at the top of a card or a group of cards. */
export function CardTitle({ children }: { children: string }) {
  return <Text variant="headingMd" accessibilityRole="header">{children}</Text>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.bgSurface, borderRadius: radius.r300, borderWidth: 1, borderColor: color.borderSecondary, overflow: "hidden" },
  padded: { padding: space.s400, gap: space.s200 },
});
