import { Pressable, ScrollView, StyleSheet } from "react-native";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

export type PillItem = { key: string; label: string };
const HIT = 4; // the pill is 40 high, so the tap area is stretched to 48

/** A row of rounded filter pills. The chosen one is filled dark with white text, like the sliding tabs. */
export function FilterPills({ items, selected, onSelect }: { items: readonly PillItem[]; selected: string; onSelect: (key: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((p) => {
        const on = p.key === selected;
        return (
          <Pressable key={p.key} onPress={() => onSelect(p.key)} hitSlop={{ top: HIT, bottom: HIT }} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [styles.pill, on ? styles.on : pressed && styles.pressed]}>
            <Text variant="bodyMd" weight={on ? "semibold" : "medium"} tone={on ? "default" : "subdued"} style={on ? styles.onLabel : undefined}>{p.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.s200, paddingVertical: space.s100 },
  pill: { height: 40, borderRadius: radius.rfull, borderWidth: 1, borderColor: color.border, backgroundColor: color.bgSurface, paddingHorizontal: space.s400, justifyContent: "center" },
  on: { borderColor: color.bgFillBrand, backgroundColor: color.bgFillBrand },
  pressed: { backgroundColor: color.bgSurfaceHover },
  onLabel: { color: color.textBrandOnBgFill },
});
