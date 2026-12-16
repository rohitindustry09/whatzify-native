import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { Tone } from "../pageFormat";
import { Badge, Banner, Button, PageHeader, Text, badgeToneOf, bannerToneOf, color, radius, space } from "../ui";

/** A status label, such as "Sent" or "Needs you". */
export function Pill({ tone, children }: { tone: Tone; children: string }) {
  return <Badge tone={badgeToneOf(tone)}>{children}</Badge>;
}

/** One number with its name under it, for the row of figures at the top of a page. */
export function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ""}`}>
      <Text variant="bodySm" tone="subdued">{label}</Text>
      <Text variant="headingLg" weight="bold" style={styles.statValue}>{String(value)}</Text>
      {note ? <Text variant="bodyXs" tone="subdued">{note}</Text> : null}
    </View>
  );
}

export type Load = "loading" | "ready" | "offline" | "problem";

/** What to show while a page has nothing to show yet: its loading shape (or a spinner), or why it could not load with a way to try again. */
export function LoadState({ load, onRetry, skeleton }: { load: Load; onRetry: () => void; skeleton?: ReactNode }) {
  if (load === "loading") return skeleton ?? <ActivityIndicator style={styles.center} color={color.icon} />;
  if (load === "ready") return null;
  return (
    <View style={styles.center}>
      <Text tone="subdued" style={styles.centerText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
      <Button onPress={onRetry}>Try again</Button>
    </View>
  );
}

/** The title of a page, with a quieter line under it, an optional back arrow, and actions at the right. */
export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: ReactNode; onBack?: () => void }) {
  return <PageHeader title={title} subtitle={subtitle} right={right} onBack={onBack} />;
}

/** A message at the top of a page, in the colour of what it says. */
export function Notice({ text, tone }: { text: string; tone: Tone }) {
  return (
    <View style={styles.notice}>
      <Banner tone={bannerToneOf(tone)}>{text}</Banner>
    </View>
  );
}

/** Shared styles for the screens that have not moved onto the parts yet. */
export const common = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  card: { backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1, borderRadius: radius.r300, padding: space.s400, gap: space.s200 },
  button: { borderRadius: radius.r200, minHeight: 44, paddingHorizontal: space.s400, alignItems: "center", justifyContent: "center", borderColor: color.border, borderWidth: 1, backgroundColor: color.bgSurface },
  buttonPrimary: { backgroundColor: color.bgFillBrand, borderColor: color.bgFillBrand },
  buttonText: { color: color.text, fontSize: 16, fontWeight: "600" },
  buttonTextPrimary: { color: color.textBrandOnBgFill },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});

const styles = StyleSheet.create({
  stat: { flexBasis: "30%", flexGrow: 1, backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1, borderRadius: radius.r300, padding: space.s300, gap: space.s025 },
  statValue: { fontSize: 28, lineHeight: 34 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s400 },
  centerText: { textAlign: "center" },
  notice: { marginHorizontal: space.s400, marginTop: space.s200 },
});
