import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icon, Text, color, radius, space, type IconName } from "../ui";
import { MORE_ITEMS, type MoreTarget } from "./MoreScreen";
import { TABS, type Tab } from "./TabBar";

export type Place = Exclude<Tab, "more"> | MoreTarget;
type Entry = { key: Place; label: string; icon: IconName; active: IconName };

const PAGES: Entry[] = TABS.flatMap((t) => (t.key === "more" ? [] : [{ key: t.key, label: t.label, icon: t.icon, active: t.active }]));
const MORE: Entry[] = MORE_ITEMS.map((i) => ({ key: i.key, label: i.title, icon: i.icon, active: i.icon }));
const WIDTH = 216;

/** Every page in a column at the left, the way Shopify admin does it on a computer. There is room, so nothing hides behind "More". */
export function SideNav({ current, shop, onSelect }: { current: Place; shop: string; onSelect: (place: Place) => void }) {
  const entry = (e: Entry) => {
    const on = e.key === current;
    return (
      <Pressable
        key={e.key} onPress={() => onSelect(e.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={e.label}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.entry, (hovered || pressed) && !on && styles.near, on && styles.on]}
      >
        <Icon name={on ? e.active : e.icon} size={20} tint={on ? color.icon : color.iconSecondary} />
        <Text variant="bodyMd" weight={on ? "semibold" : "medium"} tone={on ? "default" : "subdued"} numberOfLines={1}>{e.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.nav}>
      <View style={styles.brand}>
        <Text variant="headingLg" weight="bold">Whatzify</Text>
        <Text variant="bodyXs" tone="subdued" numberOfLines={1}>{shop}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list} accessibilityRole="tablist">
        {PAGES.map(entry)}
        <View style={styles.rule} />
        {MORE.map(entry)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { width: WIDTH, backgroundColor: color.bg, borderRightWidth: 1, borderRightColor: color.border },
  brand: { paddingHorizontal: space.s400, paddingTop: space.s400, paddingBottom: space.s300, gap: space.s025 },
  list: { paddingHorizontal: space.s200, paddingBottom: space.s400, gap: space.s050 },
  entry: { flexDirection: "row", alignItems: "center", gap: space.s200, minHeight: 36, paddingHorizontal: space.s200, borderRadius: radius.r200 },
  near: { backgroundColor: color.bgSurfaceHover },
  on: { backgroundColor: color.bgSurface, borderWidth: 1, borderColor: color.borderSecondary, paddingHorizontal: space.s200 - 1 },
  rule: { height: 1, backgroundColor: color.border, marginVertical: space.s200, marginHorizontal: space.s200 },
});
