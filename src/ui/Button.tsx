import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { buttonColors, type ButtonTone, type ButtonVariant } from "./buttonColors";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { radius, space, TOUCH } from "./tokens";

export type ButtonProps = {
  children: string;
  onPress: () => void;
  variant?: ButtonVariant;
  tone?: ButtonTone;
  disabled?: boolean;
  /** Shows a spinner in place of the label and ignores taps. The button keeps its width. */
  loading?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  /** Spoken label when it should say more than the text. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** A Polaris button: dark primary, white secondary with a hairline border, plain tertiary, and a blue link. */
export function Button({ children, onPress, variant = "secondary", tone = "default", disabled = false, loading = false, icon, fullWidth = false, accessibilityLabel, style }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled: off, busy: loading }}
      style={({ pressed }) => {
        const c = buttonColors(variant, tone, { pressed, disabled });
        const flat = variant === "plain";
        return [styles.base, flat && styles.plain, fullWidth && styles.full, { backgroundColor: c.bg, borderColor: c.border }, pressed && flat && styles.underlined, style];
      }}
    >
      {({ pressed }) => {
        const c = buttonColors(variant, tone, { pressed, disabled });
        return (
          <View style={styles.content}>
            <View style={[styles.row, loading && styles.hidden]}>
              {icon ? <Icon name={icon} size={20} tint={c.ink} /> : null}
              <Text variant="bodyMd" weight="semibold" style={{ color: c.ink, textAlign: "center" }} numberOfLines={2}>{children}</Text>
            </View>
            {loading ? <ActivityIndicator style={StyleSheet.absoluteFill} color={c.ink} /> : null}
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: TOUCH, borderRadius: radius.r200, borderWidth: 1, paddingHorizontal: space.s400, alignItems: "center", justifyContent: "center" },
  plain: { minHeight: TOUCH, paddingHorizontal: space.s100, alignSelf: "flex-start" },
  underlined: { opacity: 0.75 },
  full: { alignSelf: "stretch" },
  content: { alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s100 },
  hidden: { opacity: 0 },
});
