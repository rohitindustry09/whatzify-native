import { StyleSheet, View } from "react-native";
import { color, radius } from "./tokens";

const HEIGHT = 8;

/** A thin Polaris-style progress bar. `fraction` is 0 to 1; null means "working, but no idea how far yet" and shows a short bar. */
export function ProgressBar({ fraction, label }: { fraction: number | null; label: string }) {
  const known = fraction !== null;
  const percent = known ? Math.round(Math.min(1, Math.max(0, fraction)) * 100) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={known ? { min: 0, max: 100, now: percent } : undefined} style={styles.track}>
      <View style={[styles.fill, { width: known ? `${percent}%` : "30%" }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgFillSecondary, overflow: "hidden" },
  fill: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgInverse },
});
