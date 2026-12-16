import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { BADGE_COLORS, type BadgeTone } from "./tones";
import { radius, space } from "./tokens";

/** A Polaris badge: a small status label such as "Sent" or "Needs you". */
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: string }) {
  const c = BADGE_COLORS[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text variant="bodySm" weight="medium" style={{ color: c.ink }}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.r200, paddingHorizontal: space.s200, paddingVertical: space.s050 },
});
