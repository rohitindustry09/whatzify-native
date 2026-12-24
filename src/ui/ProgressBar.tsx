import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { percentOf } from "../progressFormat";
import { color, radius } from "./tokens";

const HEIGHT = 8;
const GLIDE_MS = 280; // how long the bar takes to catch up with a new percent, so it moves instead of jumping
const SWEEP_MS = 1300; // one pass of the "working" bar across the track
const SEGMENT = 0.35; // the "working" bar is this much of the track wide
const native = Platform.OS !== "web";

/**
 * A thin Polaris-style progress bar. `fraction` is 0 to 1 and the bar glides to each new value. Null means "working, but no idea how far":
 * a short bar then sweeps across the track, so it never looks frozen while the phone connects or prepares the file.
 * With Android's "remove animations" setting on, it jumps and sits still instead. `track` is the colour of the empty part: pass a lighter one on a tinted banner, where the default would blend in.
 */
export function ProgressBar({ fraction, label, track = color.bgFillSecondary }: { fraction: number | null; label: string; track?: string }) {
  const percent = percentOf(fraction);
  const shown = useRef(new Animated.Value(percent ?? 0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setStill(on); }).catch(() => undefined);
    const hear = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => { live = false; hear.remove(); };
  }, []);

  useEffect(() => {
    if (percent === null) return;
    if (still) { shown.setValue(percent); return; }
    const glide = Animated.timing(shown, { toValue: percent, duration: GLIDE_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [percent, still, shown]);

  useEffect(() => {
    if (percent !== null || still || width === 0) return;
    sweep.setValue(0);
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: SWEEP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [percent, still, width, sweep]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const segment = width * SEGMENT;
  const slide = sweep.interpolate({ inputRange: [0, 1], outputRange: [-segment, width] });
  const fillWidth = shown.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"], extrapolate: "clamp" });

  return (
    <View
      accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={percent === null ? undefined : { min: 0, max: 100, now: percent }}
      style={[styles.track, { backgroundColor: track }]} onLayout={onLayout}
    >
      {percent === null
        ? <Animated.View style={[styles.fill, { width: segment || "30%", transform: still ? [] : [{ translateX: slide }] }]} />
        : <Animated.View style={[styles.fill, { width: fillWidth }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgFillSecondary, overflow: "hidden" },
  fill: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgInverse },
});
