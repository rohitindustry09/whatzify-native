import { Pressable, StyleSheet, View } from "react-native";
import { Icon, Text, color, space, type IconName } from "../ui";

export type Tab = "home" | "chats" | "orders" | "whatsapp" | "more";
const TABS: { key: Tab; label: string; icon: IconName; active: IconName }[] = [
  { key: "home", label: "Home", icon: "home", active: "homeFilled" },
  { key: "chats", label: "Chats", icon: "chat", active: "chat" },
  { key: "orders", label: "Orders", icon: "order", active: "orderFilled" },
  { key: "whatsapp", label: "WhatsApp", icon: "phone", active: "phone" },
  { key: "more", label: "More", icon: "menuHorizontal", active: "menuHorizontal" },
];

const ICON_SIZE = 24;

/** The row of pages along the bottom, drawn with Shopify's own icons: the chosen page is dark (filled where Polaris has a filled icon). */
export function TabBar({ current, onSelect }: { current: Tab; onSelect: (tab: Tab) => void }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = current === t.key;
        return (
          <Pressable key={t.key} onPress={() => onSelect(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
            <Icon name={on ? t.active : t.icon} size={ICON_SIZE} tint={on ? color.iconBrand : color.iconSecondary} />
            <Text variant="bodyXs" weight={on ? "semibold" : "medium"} tone={on ? "default" : "subdued"}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopColor: color.border, borderTopWidth: 1, backgroundColor: color.bgSurface },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.s025, minHeight: 56, paddingVertical: space.s100 },
  pressed: { backgroundColor: color.bgSurfaceHover },
});
