import type { ReactNode } from "react";
import { useEffect } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import { color, radius } from "./tokens";

/*
 * Loading shapes, drawn the way BundleBee and Reelify draw them: whatever never changes (page titles, headings, labels)
 * is shown as it really is, and only what depends on the store is a quietly pulsing bar of the right size.
 * Every bar shares one animation, so a whole screen of them pulses together and costs one timer, not dozens.
 */

const PULSE_MS = 750;
const LOW = 0.45;
const native = Platform.OS !== "web";

const pulse = new Animated.Value(0);
const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [LOW, 1] });
let users = 0;
let loop: Animated.CompositeAnimation | null = null;
let reducedMotion = false;

function halt(resting: number) {
  loop?.stop();
  loop = null;
  pulse.setValue(resting);
}

function begin() {
  if (loop || reducedMotion) return;
  const half = (toValue: number) => Animated.timing(pulse, { toValue, duration: PULSE_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: native });
  loop = Animated.loop(Animated.sequence([half(1), half(0)]));
  loop.start();
}

function join() {
  users += 1;
  begin();
}

function leave() {
  users = Math.max(0, users - 1);
  if (users === 0) halt(0);
}

const setReducedMotion = (on: boolean) => {
  reducedMotion = on;
  if (on) halt(1); // bars stay solid instead of pulsing
  else if (users > 0) begin();
};
AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion).catch(() => undefined);
AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);

type BoneProps = { w?: DimensionValue; h?: DimensionValue; r?: number; style?: StyleProp<ViewStyle> };

/** One bar standing in for a piece of text, a picture or a button that has not arrived yet. */
export function Bone({ w = "100%", h = 14, r = radius.r200, style }: BoneProps) {
  useEffect(() => { join(); return leave; }, []);
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: color.border, opacity: reducedMotion ? 0.75 : opacity }, styles.bone, style]} />;
}

/** The frame around a loading shape: one "Loading" for screen readers instead of a dozen empty bars. */
export function Loading({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.frame, style]} accessible accessibilityRole="progressbar" accessibilityLabel="Loading" accessibilityState={{ busy: true }}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flexGrow: 1 },
  bone: { flexShrink: 0 },
});
