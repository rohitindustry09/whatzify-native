import { useState, type ReactNode } from "react";
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { FONT_FAMILY } from "./fontWeight";
import { Text } from "./Text";
import { color, radius, space, TOUCH, type as typeScale } from "./tokens";

export type TextFieldProps = Omit<TextInputProps, "style"> & {
  label?: string;
  helpText?: string;
  /** Shown under the field in red, and turns the border red. */
  error?: string | null;
  /** Something drawn inside the box before the text, such as a search icon. */
  leading?: ReactNode;
  /** A taller box for a few lines of text. */
  rows?: number;
  style?: StyleProp<ViewStyle>;
};

const PAD_V = 10;
const PAD_H = space.s300;

/** A Polaris text field: an optional label above, a bordered box that gets a blue ring when you type in it, help or an error below. */
export function TextField({ label, helpText, error, leading, rows, style, onFocus, onBlur, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const multiline = input.multiline === true || rows !== undefined;
  const body = typeScale.bodyMd;
  const borderColor = error ? color.bgFillCritical : focused ? color.borderFocus : color.inputBorder;
  return (
    <View style={[styles.wrap, style]}>
      {label ? <Text variant="bodyMd" weight="medium">{label}</Text> : null}
      <View style={[styles.box, { borderColor, borderWidth: focused ? 2 : 1, paddingHorizontal: focused ? PAD_H - 1 : PAD_H }, multiline && { minHeight: (rows ?? 3) * body.lineHeight + 2 * PAD_V, alignItems: "flex-start" }]}>
        {leading}
        <TextInput
          {...input}
          multiline={multiline}
          accessibilityLabel={input.accessibilityLabel ?? label ?? input.placeholder}
          placeholderTextColor={color.textSecondary}
          textAlignVertical={multiline ? "top" : "center"}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, { fontFamily: FONT_FAMILY.regular, fontSize: body.fontSize, lineHeight: body.lineHeight }, multiline && styles.multi]}
        />
      </View>
      {error ? <Text variant="bodySm" tone="critical">{error}</Text> : helpText ? <Text variant="bodySm" tone="subdued">{helpText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.s100 },
  box: { minHeight: TOUCH, borderRadius: radius.r200, backgroundColor: color.inputBgSurface, flexDirection: "row", alignItems: "center", gap: space.s200 },
  input: { flex: 1, minWidth: 0, color: color.text, paddingVertical: PAD_V, paddingHorizontal: 0 },
  multi: { alignSelf: "stretch" },
});
