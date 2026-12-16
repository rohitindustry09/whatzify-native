import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { MenuItem } from "../chatActions";
import { colors, space } from "../theme";

type Props = { visible: boolean; items: MenuItem[]; onClose: () => void; onPick: (item: MenuItem) => void; onDetails: () => void };

/** The list of things you can do to a chat, shown over the chat. Tapping outside it, or Android's back button, closes it. */
export function ActionSheet({ visible, items, onClose, onPick, onDetails }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* The dimmed area closes the menu for sighted users; it is not one big button for screen readers, so the items stay reachable. */}
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView>
            {items.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onPick(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: item.selected === true }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                <Text style={[styles.label, item.confirm ? styles.danger : null]}>{item.label}</Text>
                {item.selected ? <Text style={styles.tick}>✓</Text> : null}
              </Pressable>
            ))}
            <Pressable onPress={onDetails} accessibilityRole="button" style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <Text style={styles.label}>Tags and notes</Text>
            </Pressable>
            <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <Text style={styles.muted}>Close</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(20,32,27,0.4)", justifyContent: "flex-end" },
  sheet: { maxHeight: "75%", backgroundColor: colors.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingVertical: space.s },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, paddingHorizontal: space.m },
  label: { color: colors.ink, fontSize: 16 },
  danger: { color: colors.danger },
  muted: { color: colors.muted, fontSize: 16 },
  tick: { color: colors.accent, fontSize: 18, fontWeight: "700" },
  pressed: { backgroundColor: colors.paper },
});
