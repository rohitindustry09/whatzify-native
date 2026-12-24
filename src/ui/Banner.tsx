import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { BANNER_STYLES, type BannerTone } from "./tones";
import { radius, space } from "./tokens";

type BannerProps = {
  tone?: BannerTone;
  title?: string;
  children?: ReactNode;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  /** Replaces the icon the tone would show. */
  icon?: IconName;
  /** A short value pinned to the right of the title, such as "37%". It keeps its own space, so the title never moves when it changes. */
  trailing?: string;
  /** False for a banner whose numbers change many times a second: a screen reader then reads it when asked, instead of announcing every change. */
  live?: boolean;
};

/** A Polaris banner: a short message that needs attention, with an icon and an optional action. */
export function Banner({ tone = "info", title, children, action, secondary, icon, trailing, live = true }: BannerProps) {
  const s = BANNER_STYLES[tone];
  const heading = title ? <Text variant="bodyMd" weight="semibold" style={[{ color: s.ink }, trailing === undefined ? null : styles.grow]} numberOfLines={trailing === undefined ? undefined : 1}>{title}</Text> : null;
  return (
    <View style={[styles.banner, { backgroundColor: s.bg, borderColor: s.border }]} accessibilityRole="alert" accessibilityLiveRegion={live ? "polite" : "none"}>
      <Icon name={icon ?? s.iconName} size={20} tint={s.icon} />
      <View style={styles.body}>
        {trailing === undefined ? heading : (
          <View style={styles.head}>
            {heading}
            <Text variant="bodyMd" weight="semibold" style={[{ color: s.ink }, styles.trailing]} numberOfLines={1}>{trailing}</Text>
          </View>
        )}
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
  head: { flexDirection: "row", alignItems: "baseline", gap: space.s200 },
  grow: { flex: 1 },
  trailing: { minWidth: 44, textAlign: "right", fontVariant: ["tabular-nums"] }, // fixed room and equal-width digits: "5%" to "100%" never shifts anything
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s300, alignItems: "center" },
});
