import { Pressable, StyleSheet, View } from "react-native";
import type { Tone } from "../pageFormat";
import { Card, Icon, Text, color, radius, space } from "../ui";
import { Pill } from "./parts";

const ICON_BOX = 40;

type Props = { tone: Tone; title: string; subtitle: string; status: string; onPress: () => void; accessibilityLabel: string };

/**
 * The WhatsApp status at the top of Home, laid out the way Shopify lays out a status card: a plain white card, a neutral icon box,
 * the name with a standard status badge beside it, a quiet line under it, and an arrow. The colour lives only in the badge.
 */
export function ConnectionCard({ tone, title, subtitle, status, onPress, accessibilityLabel }: Props) {
  return (
    <Card padded={false}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.iconBox}>
          <Icon name="phone" size={22} tint={color.icon} />
        </View>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Text variant="headingSm" weight="semibold">{title}</Text>
            <Pill tone={tone}>{status}</Pill>
          </View>
          <Text variant="bodyMd" tone="subdued" numberOfLines={2}>{subtitle}</Text>
        </View>
        <Icon name="chevronRight" size={20} tint={color.iconSecondary} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s300, padding: space.s400 },
  pressed: { backgroundColor: color.bgSurfaceHover },
  iconBox: { width: ICON_BOX, height: ICON_BOX, borderRadius: radius.r300, backgroundColor: color.bgFillSecondary, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: space.s100 },
  titleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: space.s200, rowGap: space.s100 },
});
