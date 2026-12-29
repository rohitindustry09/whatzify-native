import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { color, space } from "./tokens";

type Props = {
  leading?: ReactNode;
  title: string;
  /** Drawn right after the title, for example a pin. */
  titleAdornment?: ReactNode;
  /** Sits at the right of the title line, for example a time. */
  topRight?: ReactNode;
  subtitle?: string;
  subtitleLines?: number;
  /** Sits at the right of the subtitle line, for example an unread count. */
  bottomRight?: ReactNode;
  footer?: ReactNode;
  /** Sits at the far right, in the middle of the row, for example a remove button. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** This row's page is the one shown beside the list. */
  selected?: boolean;
  /** Shows a chevron at the right to say the row opens something. */
  chevron?: boolean;
  /** The hairline under the row. Turn it off for the last row of a card. */
  divider?: boolean;
  accessibilityLabel?: string;
};

/** A Polaris list row: an optional avatar or icon, a title and a quieter line under it, and things on the right. */
export function Row({ leading, title, titleAdornment, topRight, subtitle, subtitleLines = 1, bottomRight, footer, trailing, onPress, selected = false, chevron = false, divider = true, accessibilityLabel }: Props) {
  const content = (
    <>
      {leading}
      <View style={styles.body}>
        <View style={styles.line}>
          <View style={styles.titleBox}>
            <Text variant="bodyMd" weight="semibold" numberOfLines={1} style={styles.shrink}>{title}</Text>
            {titleAdornment}
          </View>
          {topRight}
        </View>
        {subtitle !== undefined || bottomRight ? (
          <View style={styles.line}>
            <Text variant="bodySm" tone="subdued" numberOfLines={subtitleLines} style={styles.grow}>{subtitle ?? ""}</Text>
            {bottomRight}
          </View>
        ) : null}
        {footer}
      </View>
      {trailing}
      {chevron ? <Icon name="chevronRight" size={20} tint={color.iconSecondary} /> : null}
    </>
  );
  const edge = divider ? styles.divider : null;
  const chosen = selected ? styles.selected : null;
  if (!onPress) return <View style={[styles.row, edge]}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={selected ? { selected } : undefined} style={({ pressed }) => [styles.row, edge, chosen, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  selected: { backgroundColor: color.bgSurfaceSelected },
  row: { flexDirection: "row", alignItems: "center", gap: space.s300, paddingHorizontal: space.s400, paddingVertical: space.s300, backgroundColor: color.bgSurface },
  divider: { borderBottomColor: color.borderSecondary, borderBottomWidth: 1 },
  pressed: { backgroundColor: color.bgSurfaceHover },
  body: { flex: 1, gap: space.s025 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s200 },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  titleBox: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s100 },
});
