import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { Tone } from "../pageFormat";
import { colors, space } from "../theme";

const TONE_BACK: Record<Tone, string> = { ok: colors.okSoft, warn: colors.warnSoft, info: colors.okSoft, bad: colors.dangerSoft, plain: colors.paper };
const TONE_INK: Record<Tone, string> = { ok: colors.accent, warn: colors.ink, info: colors.accent, bad: colors.danger, plain: colors.muted };

export function Pill({ tone, children }: { tone: Tone; children: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: TONE_BACK[tone] }]}>
      <Text style={[styles.pillText, { color: TONE_INK[tone] }]}>{children}</Text>
    </View>
  );
}

export function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ""}`}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {note ? <Text style={styles.statNote}>{note}</Text> : null}
    </View>
  );
}

export type Load = "loading" | "ready" | "offline" | "problem";

/** What to show while a page has nothing to show yet: a spinner, or why it could not load with a way to try again. */
export function LoadState({ load, onRetry }: { load: Load; onRetry: () => void }) {
  if (load === "loading") return <ActivityIndicator style={styles.center} color={colors.accent} />;
  if (load === "ready") return null;
  return (
    <View style={styles.center}>
      <Text style={styles.stateText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
      <Pressable onPress={onRetry} accessibilityRole="button" style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>Try again</Text></Pressable>
    </View>
  );
}

export function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {right}
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Notice({ text, tone }: { text: string; tone: Tone }) {
  return (
    <View style={[styles.notice, { backgroundColor: TONE_BACK[tone] }]} accessibilityLiveRegion="polite">
      <Text style={[styles.noticeText, { color: tone === "plain" ? colors.ink : TONE_INK[tone] }]}>{text}</Text>
    </View>
  );
}

export const common = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: space.m, gap: 6 },
  button: { borderRadius: 10, paddingVertical: 11, paddingHorizontal: space.m, alignItems: "center", borderColor: colors.line, borderWidth: 1, backgroundColor: colors.card },
  buttonPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  buttonText: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  buttonTextPrimary: { color: colors.accentInk },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});

const styles = StyleSheet.create({
  pill: { alignSelf: "flex-start", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: "700" },
  stat: { flexBasis: "30%", flexGrow: 1, backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: space.m, gap: 2 },
  statValue: { color: colors.ink, fontSize: 26, fontWeight: "800" },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  statNote: { color: colors.muted, fontSize: 11 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.l, gap: space.m },
  stateText: { color: colors.muted, fontSize: 15, textAlign: "center" },
  retry: { borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: space.l },
  retryText: { color: colors.ink, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  header: { padding: space.m, gap: 2, borderBottomColor: colors.line, borderBottomWidth: 1, backgroundColor: colors.card },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: colors.ink, fontSize: 26, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 12 },
  notice: { borderRadius: 10, padding: space.m, marginHorizontal: space.m, marginTop: space.s },
  noticeText: { fontSize: 14, fontWeight: "600" },
});
