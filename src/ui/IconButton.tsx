import { Pressable, StyleSheet } from "react-native";
import { Icon, type IconName } from "./Icon";
import { color, TOUCH } from "./tokens";

/** A round tap target with just an icon, such as the gear at the top of a page. The label is what a screen reader says. */
export function IconButton({ name, label, onPress, filled = false }: { name: IconName; label: string; onPress: () => void; filled?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.button, filled && styles.filled, pressed && (filled ? styles.filledPressed : styles.pressed)]}>
      <Icon name={name} size={20} tint={color.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: color.bgFillTransparentSecondary },
  filled: { backgroundColor: color.bgFillSecondary }, // off-white, so the arrow reads as a button on the white header
  filledPressed: { backgroundColor: "#E3E3E3" },
});
