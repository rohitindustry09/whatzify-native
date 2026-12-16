import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { color, space, TOUCH } from "./tokens";

/** The top of a Polaris page: an optional back arrow, the title with a quieter line under it, and actions at the right. */
export function PageHeader({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={4} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Icon name="arrowLeft" size={20} tint={color.icon} />
        </Pressable>
      ) : null}
      <View style={styles.text}>
        <Text variant="headingLg" numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text variant="bodySm" tone="subdued" numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: space.s200, paddingHorizontal: space.s400, paddingVertical: space.s300, backgroundColor: color.bg },
  back: { width: TOUCH, height: TOUCH, marginLeft: -space.s300, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: color.bgFillTransparentSecondary },
  text: { flex: 1 },
});
