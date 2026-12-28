import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import { Icon, type IconName } from "./Icon";
import { color, TOUCH } from "./tokens";

/** A round tap target with just an icon, such as the gear at the top of a page. The label is what a screen reader says. */
export function IconButton({ name, label, onPress, filled = false, large = false, on = false, busy = false }: {
  name: IconName; label: string; onPress: () => void; filled?: boolean; large?: boolean;
  /** Something this button switched on: drawn dark, like a pressed key. */
  on?: boolean; busy?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on, busy }} style={({ pressed }) => [styles.button, large && styles.large, filled && styles.filled, pressed && (filled ? styles.filledPressed : styles.pressed), on && styles.on]}>
      {busy ? <ActivityIndicator size="small" color={on ? color.bgSurface : color.icon} /> : <Icon name={name} size={large ? ICON_LARGE : ICON} tint={on ? color.bgSurface : color.icon} />}
    </Pressable>
  );
}

const ICON = 20;
const ICON_LARGE = 28;
const TOUCH_LARGE = 52;

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
  large: { width: TOUCH_LARGE, height: TOUCH_LARGE, borderRadius: TOUCH_LARGE / 2 },
  pressed: { backgroundColor: color.bgFillTransparentSecondary },
  filled: { backgroundColor: color.bgFillSecondary }, // off-white, so the arrow reads as a button on the white header
  on: { backgroundColor: color.bgInverse },
  filledPressed: { backgroundColor: "#E3E3E3" },
});
