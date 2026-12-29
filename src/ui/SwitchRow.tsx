import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from "react-native";
import { Text } from "./Text";
import { color, space } from "./tokens";

/** In a browser window the knob would turn teal when it is on. A phone does not know this setting and ignores it. */
const KNOB_ON = { activeThumbColor: color.bgSurface } as object;

type Props = {
  title: string;
  hint: string;
  value: boolean;
  /** Not known yet, or a change is being made: the switch cannot be used. */
  disabled?: boolean;
  busy?: boolean;
  onToggle: () => void;
  /** An extra line under the hint, for example an error. */
  footnote?: string | null;
};

/** A settings row with a switch on the right, like Shopify's own settings lists. The whole row is the tap target. */
export function SwitchRow({ title, hint, value, disabled = false, busy = false, onToggle, footnote }: Props) {
  return (
    <Pressable onPress={onToggle} disabled={disabled || busy} accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked: value, disabled: disabled || busy }} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.text}>
        <Text variant="bodyMd" weight="semibold">{title}</Text>
        <Text variant="bodySm" tone="subdued">{hint}</Text>
        {footnote ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{footnote}</Text> : null}
      </View>
      {busy ? <ActivityIndicator color={color.icon} /> : (
        <View pointerEvents="none">
          <Switch value={value} disabled={disabled} trackColor={{ false: color.iconSecondary, true: color.bgFillBrand }} thumbColor={color.bgSurface} {...KNOB_ON} ios_backgroundColor={color.iconSecondary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s300, paddingHorizontal: space.s400, paddingVertical: space.s300 },
  text: { flex: 1, gap: space.s050 },
  pressed: { backgroundColor: color.bgSurfaceHover },
});
