import { Pressable, StyleSheet, View } from "react-native";
import { Button, Icon, Text, color, radius, space, TOUCH } from "../ui";
import { suggestHeadline } from "../suggest";
import type { SuggestOption } from "../api";

/** What the sparkle brought back: one drafted reply, or follow-ups to pick from. Either way it only fills the text box; nothing is sent. */
export type Suggestion = { kind: "reply"; text: string } | { kind: "options"; options: SuggestOption[] };

type Props = {
  suggestion: Suggestion;
  onUse: (text: string) => void;
  onClose: () => void;
};

export function SuggestTray({ suggestion, onUse, onClose }: Props) {
  const head = suggestHeadline(suggestion.kind);
  return (
    <View style={styles.tray} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <Icon name="magic" size={16} tint={color.icon} />
        <View style={styles.titles}>
          <Text variant="bodySm" weight="semibold">{head.title}</Text>
          <Text variant="bodyXs" tone="subdued">{head.hint}</Text>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close the suggestion" hitSlop={8} style={styles.close}>
          <Icon name="x" size={18} tint={color.icon} />
        </Pressable>
      </View>
      {suggestion.kind === "reply" ? (
        <>
          <Text variant="bodyMd" style={styles.draft} selectable>{suggestion.text}</Text>
          <Button variant="primary" onPress={() => onUse(suggestion.text)}>Use this reply</Button>
        </>
      ) : (
        <View style={styles.options}>
          {suggestion.options.map((option) => (
            <Pressable key={option.label} onPress={() => onUse(option.text)} accessibilityRole="button" accessibilityLabel={`Use: ${option.label}`}
              style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}>
              <Text variant="bodySm" weight="medium">{option.label}</Text>
              <Text variant="bodyXs" tone="subdued" numberOfLines={2}>{option.text}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: { gap: space.s200, padding: space.s300, borderRadius: radius.r300, backgroundColor: color.bgSurfaceSecondary, borderColor: color.border, borderWidth: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  titles: { flex: 1 },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  draft: { paddingVertical: space.s100 },
  options: { gap: space.s150 },
  option: { minHeight: TOUCH, gap: space.s050, paddingHorizontal: space.s300, paddingVertical: space.s200, borderRadius: radius.r200, backgroundColor: color.bgSurface, borderColor: color.border, borderWidth: 1 },
  optionPressed: { backgroundColor: color.bgSurfaceHover },
});
