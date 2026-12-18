import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Icon, Text, color, radius, space } from "../ui";
import { errorLine, translatedLabel } from "../translate";
import type { TranslationState } from "../translationState";

const BUTTON = 36;

/** The round translate button beside a customer's message. Filled while the English version is showing. */
export function TranslateButton({ state, onPress }: { state?: TranslationState; onPress: () => void }) {
  const open = state?.status === "done" && state.open;
  const label = !state ? "Translate this message to English"
    : state.status === "loading" ? "Translating"
    : state.status === "error" ? "Translation failed. Tap to try again"
    : open ? "Hide the English translation" : "Show the English translation";
  return (
    <Pressable
      onPress={onPress} disabled={state?.status === "loading"} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: state?.status === "loading", selected: open }}
      hitSlop={6} style={({ pressed }) => [styles.button, open && styles.buttonOn, state?.status === "error" && styles.buttonError, pressed && styles.pressed]}
    >
      {state?.status === "loading"
        ? <ActivityIndicator size="small" color={color.icon} />
        : <Icon name="languageTranslate" size={18} tint={open ? color.bgSurface : state?.status === "error" ? color.iconCritical : color.icon} />}
    </Pressable>
  );
}

/** What goes under the customer's own words: the English text, a short wait notice, or why it did not work. Nothing when it is hidden. */
export function TranslatedBox({ state }: { state?: TranslationState }) {
  if (!state) return null;
  if (state.status === "loading") return <View style={styles.box}><Text variant="bodySm" tone="subdued">Translating…</Text></View>;
  if (state.status === "error") return <View style={styles.box}><Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{errorLine(state.reason)}</Text></View>;
  if (!state.open) return null;
  const alreadyEnglish = state.from.toLowerCase() === "en";
  return (
    <View style={styles.box}>
      <Text variant="bodyXs" weight="semibold" tone="subdued">{translatedLabel(state.from)}</Text>
      {alreadyEnglish ? null : <Text variant="bodyMd" selectable>{state.text}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: BUTTON, height: BUTTON, borderRadius: radius.rfull, alignItems: "center", justifyContent: "center", backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1 },
  buttonOn: { backgroundColor: color.bgInverse, borderColor: color.bgInverse },
  buttonError: { borderColor: color.borderCritical },
  pressed: { opacity: 0.7 },
  box: { gap: space.s050, marginTop: space.s100, paddingTop: space.s150, borderTopColor: color.borderSecondary, borderTopWidth: 1 },
});
