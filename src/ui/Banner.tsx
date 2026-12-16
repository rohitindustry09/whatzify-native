import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { BANNER_STYLES, type BannerTone } from "./tones";
import { radius, space } from "./tokens";

/** A Polaris banner: a short message that needs attention, with an icon and an optional action. */
export function Banner({ tone = "info", title, children, action, secondary }: { tone?: BannerTone; title?: string; children?: ReactNode; action?: { label: string; onPress: () => void }; secondary?: { label: string; onPress: () => void } }) {
  const s = BANNER_STYLES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: s.bg, borderColor: s.border }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name={s.iconName} size={20} tint={s.icon} />
      <View style={styles.body}>
        {title ? <Text variant="bodyMd" weight="semibold" style={{ color: s.ink }}>{title}</Text> : null}
        {typeof children === "string" ? <Text variant="bodyMd" style={{ color: s.ink }}>{children}</Text> : children}
        {action || secondary ? (
          <View style={styles.actions}>
            {action ? <Button variant="plain" tone={tone === "critical" ? "critical" : "default"} onPress={action.onPress}>{action.label}</Button> : null}
            {secondary ? <Button variant="plain" tone="default" onPress={secondary.onPress}>{secondary.label}</Button> : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", gap: space.s300, padding: space.s400, borderRadius: radius.r300, borderWidth: 1 },
  body: { flex: 1, gap: space.s050 },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s300, alignItems: "center" },
});
