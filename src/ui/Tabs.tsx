import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { color, radius, space, TOUCH } from "./tokens";

export type TabItem = { key: string; label: string; count?: number };

const UNDERLINE = 2;

/** Polaris tabs: a row of labels along a hairline, the chosen one underlined in black. Scrolls sideways when there are many. */
export function Tabs({ items, selected, onSelect }: { items: readonly TabItem[]; selected: string; onSelect: (key: string) => void }) {
  return (
    <View style={styles.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {items.map((t) => {
          const on = t.key === selected;
          return (
            <Pressable key={t.key} onPress={() => onSelect(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
              <Text variant="bodyMd" weight="medium" tone={on ? "default" : "subdued"}>{t.label}</Text>
              {t.count !== undefined ? (
                <View style={styles.count}><Text variant="bodyXs" weight="medium" tone="subdued">{t.count > 99 ? "99+" : String(t.count)}</Text></View>
              ) : null}
              {on ? <View style={styles.underline} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: color.bgSurface, borderBottomColor: color.border, borderBottomWidth: 1 },
  row: { paddingHorizontal: space.s200 },
  tab: { minHeight: TOUCH, paddingHorizontal: space.s300, flexDirection: "row", alignItems: "center", gap: space.s150 },
  underline: { position: "absolute", left: space.s300, right: space.s300, bottom: 0, height: UNDERLINE, backgroundColor: color.bgFillBrand },
  count: { minWidth: 20, height: 20, borderRadius: radius.r200, paddingHorizontal: space.s150, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillTransparentSecondary },
});
