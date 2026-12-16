import { useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { FONT_FAMILY } from "./fontWeight";
import { Icon } from "./Icon";
import { color, radius, space, TOUCH, type as typeScale } from "./tokens";

type Props = Omit<TextInputProps, "style" | "value" | "onChangeText"> & { value: string; onChangeText: (text: string) => void; style?: StyleProp<ViewStyle> };

const HEIGHT = 48;
const CLEAR_SIZE = 28;

/**
 * Shopify's search box: a rounded white field with a magnifier, a soft edge that turns into Polaris's blue ring when you type,
 * and a round clear button (the system one only exists on iPhone, so this draws its own on both).
 */
export function SearchField({ value, onChangeText, style, onFocus, onBlur, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  const body = typeScale.bodyMd;
  return (
    // The whole rounded box opens the keyboard, not only the text line inside it: the magnifier and the edges used to do nothing.
    <Pressable onPress={() => box.current?.focus()} accessible={false} style={[styles.box, focused ? styles.boxFocused : styles.boxIdle, style]}>
      <Icon name="search" size={20} tint={focused ? color.icon : color.iconSecondary} />
      <TextInput
        {...input}
        ref={box}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={input.accessibilityLabel ?? input.placeholder}
        placeholderTextColor={color.textSecondary}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[styles.input, { fontFamily: FONT_FAMILY.regular, fontSize: body.fontSize, lineHeight: body.lineHeight }]}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => { onChangeText(""); box.current?.focus(); }}
          hitSlop={(TOUCH - CLEAR_SIZE) / 2}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
        >
          <Icon name="x" size={14} tint={color.textBrandOnBgFill} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    height: HEIGHT, flexDirection: "row", alignItems: "center", gap: space.s200, paddingLeft: space.s400, paddingRight: space.s200, borderRadius: radius.r400, backgroundColor: color.bgSurface,
  },
  boxIdle: { borderWidth: 1, borderColor: color.border, shadowColor: "#1A1A1A", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  boxFocused: { borderWidth: 2, borderColor: color.borderFocus, paddingLeft: space.s400 - 1, paddingRight: space.s200 - 1 },
  // alignSelf stretch makes the text field as tall as the box, so a tap anywhere along its height lands on it.
  input: { flex: 1, alignSelf: "stretch", textAlignVertical: "center", color: color.text, paddingVertical: 0, paddingHorizontal: 0 },
  clear: { width: CLEAR_SIZE, height: CLEAR_SIZE, borderRadius: CLEAR_SIZE / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.iconSecondary },
  clearPressed: { backgroundColor: color.icon },
});
