import { Pressable, ScrollView, StyleSheet } from "react-native";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

export type PillItem = { key: string; label: string };
const HIT = 6; // the pill is 36 high, so the tap area is stretched to 48

/** A row of Polaris filter pills. The chosen one gets a dark border and a grey fill. */
export function FilterPills({ items, selected, onSelect }: { items: readonly PillItem[]; selected: string; onSelect: (key: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((p) => {
        const on = p.key === selected;
        return (
          <Pressable key={p.key} onPress={() => onSelect(p.key)} hitSlop={{ top: HIT, bottom: HIT }} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, on && styles.on]}>
            <Text variant="bodyMd" weight="medium" tone={on ? "default" : "subdued"}>{p.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.s200, paddingVertical: space.s100 },
  pill: { height: 36, borderRadius: radius.r200, borderWidth: 1, borderColor: color.border, backgroundColor: color.bgSurface, paddingHorizontal: space.s300, justifyContent: "center" },
  on: { borderColor: color.bgFillBrand, backgroundColor: color.bgSurfaceSelected },
});
