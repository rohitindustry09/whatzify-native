import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { percentOf } from "../progressFormat";
import { color, radius } from "./tokens";
import { useStillness } from "./useStillness";

const HEIGHT = 8;
const GLIDE_MS = 280; // how long the bar takes to catch up with a new percent, so it moves instead of jumping
const SWEEP_MS = 1300; // one pass of the "working" bar across the track
const SEGMENT = 0.35; // the "working" bar is this much of the track wide
const native = Platform.OS !== "web";

/**
 * A thin Polaris-style progress bar. `fraction` is 0 to 1 and the bar glides to each new value. Null means "working, but no idea how far":
 * a short bar then sweeps across the track, so it never looks frozen while the phone connects.
 * With Android's "remove animations" setting on, it jumps and sits still instead. `track` is the colour of the empty part: pass a lighter one on a tinted banner, where the default would blend in.
 *
 * The sweeping bar and the filling bar are two components on purpose. Android moves the sweeping one itself and leaves it where it was, so when
 * both were one view, a download that began mid-sweep showed its "8%" floating in the middle of the track.
 */
export function ProgressBar({ fraction, label, track = color.bgFillSecondary }: { fraction: number | null; label: string; track?: string }) {
  const percent = percentOf(fraction);
  const still = useStillness();
  const [width, setWidth] = useState(0);
  return (
    <View
      accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={percent === null ? undefined : { min: 0, max: 100, now: percent }}
      style={[styles.track, { backgroundColor: track }]} onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
    >
      {percent === null ? <Sweep width={width} still={still} /> : <Fill percent={percent} still={still} />}
    </View>
  );
}

/** The known part: always starts at the left edge and only grows. */
function Fill({ percent, still }: { percent: number; still: boolean }) {
  const shown = useRef(new Animated.Value(percent)).current;
  useEffect(() => {
    if (still) { shown.setValue(percent); return undefined; }
    const glide = Animated.timing(shown, { toValue: percent, duration: GLIDE_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [percent, still, shown]);
  return <Animated.View style={[styles.fill, { width: shown.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"], extrapolate: "clamp" }) }]} />;
}

/** "Working": a short bar that crosses the track again and again. */
function Sweep({ width, still }: { width: number; still: boolean }) {
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still || width === 0) return undefined;
    sweep.setValue(0);
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: SWEEP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [still, width, sweep]);
  const segment = width * SEGMENT;
  const slide = sweep.interpolate({ inputRange: [0, 1], outputRange: [-segment, width] });
  return <Animated.View style={[styles.fill, { width: segment || "30%", transform: still ? [] : [{ translateX: slide }] }]} />;
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgFillSecondary, overflow: "hidden" },
  fill: { height: HEIGHT, borderRadius: radius.r200, backgroundColor: color.bgInverse },
});
