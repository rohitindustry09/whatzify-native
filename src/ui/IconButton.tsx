import { Pressable, StyleSheet } from "react-native";
import { Icon, type IconName } from "./Icon";
import { color, TOUCH } from "./tokens";

/** A round tap target with just an icon, such as the gear at the top of a page. The label is what a screen reader says. */
export function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon name={name} size={20} tint={color.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: color.bgFillTransparentSecondary },
});
