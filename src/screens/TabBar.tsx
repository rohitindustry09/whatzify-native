import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

export type Tab = "home" | "chats" | "orders" | "whatsapp" | "more";
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "home", label: "Home", icon: "⌂" }, { key: "chats", label: "Chats", icon: "✉" }, { key: "orders", label: "Orders", icon: "▤" },
  { key: "whatsapp", label: "WhatsApp", icon: "☎" }, { key: "more", label: "More", icon: "⋯" },
];

/** The row of pages along the bottom, like the menu in Shopify admin. */
export function TabBar({ current, onSelect }: { current: Tab; onSelect: (tab: Tab) => void }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((t) => (
        <Pressable key={t.key} onPress={() => onSelect(t.key)} accessibilityRole="tab" accessibilityState={{ selected: current === t.key }} accessibilityLabel={t.label} style={styles.tab}>
          <Text style={[styles.icon, current === t.key && styles.on]}>{t.icon}</Text>
          <Text style={[styles.label, current === t.key && styles.on]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopColor: colors.line, borderTopWidth: 1, backgroundColor: colors.card },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, minHeight: 52, justifyContent: "center" },
  icon: { color: colors.muted, fontSize: 18 },
  label: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  on: { color: colors.accent },
});
