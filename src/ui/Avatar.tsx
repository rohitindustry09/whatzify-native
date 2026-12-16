import { StyleSheet, View } from "react-native";
import { avatarColors, initialsOf } from "./initials";
import { Icon } from "./Icon";
import { Text } from "./Text";

/** A round avatar: the customer's initials on a colour that stays the same for that name, or a person for a bare phone number. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { bg, ink } = avatarColors(name);
  const initials = initialsOf(name);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {initials ? <Text variant="bodyMd" weight="semibold" style={{ color: ink, fontSize: size * 0.4, lineHeight: size * 0.5 }}>{initials}</Text> : <Icon name="person" size={size * 0.5} tint={ink} />}
    </View>
  );
}

const styles = StyleSheet.create({ circle: { alignItems: "center", justifyContent: "center" } });
