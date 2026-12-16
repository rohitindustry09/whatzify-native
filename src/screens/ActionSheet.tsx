import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { MenuItem } from "../chatActions";
import { Icon, Text, color, radius, space, TOUCH } from "../ui";

type Props = { visible: boolean; items: MenuItem[]; onClose: () => void; onPick: (item: MenuItem) => void; onDetails: () => void };

/** The list of things you can do to a chat, shown over the chat as a Polaris-style bottom sheet. Tapping outside it, or Android's back button, closes it. */
export function ActionSheet({ visible, items, onClose, onPick, onDetails }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* The dimmed area closes the menu for sighted users; it is not one big button for screen readers, so the items stay reachable. */}
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.grip} />
          <ScrollView>
            {items.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onPick(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: item.selected === true }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                <Text variant="bodyMd" tone={item.confirm ? "critical" : "default"} weight={item.selected ? "semibold" : "regular"}>{item.label}</Text>
                {item.selected ? <Icon name="check" size={20} tint={color.icon} /> : null}
              </Pressable>
            ))}
            <View style={styles.rule} />
            <Pressable onPress={onDetails} accessibilityRole="button" style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <Text variant="bodyMd">Tags and notes</Text>
              <Icon name="chevronRight" size={20} tint={color.iconSecondary} />
            </Pressable>
            <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <Text variant="bodyMd" tone="subdued">Close</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.backdrop, justifyContent: "flex-end" },
  sheet: { maxHeight: "75%", backgroundColor: color.bgSurface, borderTopLeftRadius: radius.r400, borderTopRightRadius: radius.r400, paddingBottom: space.s200 },
  grip: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, marginVertical: space.s200, backgroundColor: color.borderSecondary },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: TOUCH + 4, paddingHorizontal: space.s400 },
  pressed: { backgroundColor: color.bgSurfaceHover },
  rule: { height: 1, marginVertical: space.s100, backgroundColor: color.border },
});
