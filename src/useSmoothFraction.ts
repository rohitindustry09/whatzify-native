import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { glidePlan, playedFraction } from "./voiceFormat";

/**
 * A 0-to-1 value that follows a player's position smoothly. While it plays, the value runs evenly to the end of the clip, and it is only
 * put right when it drifts or the listener jumps to another place. With Android's "remove animations" setting on, it simply follows
 * each update.
 */
export function useSmoothFraction(input: { current: number; duration: number; playing: boolean }): Animated.Value {
  const { current, duration, playing } = input;
  const shown = useRef(new Animated.Value(0)).current;
  const shownNow = useRef(0);
  const running = useRef(false);
  const run = useRef<Animated.CompositeAnimation | null>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setStill(on); }).catch(() => undefined);
    const hear = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => { live = false; hear.remove(); };
  }, []);

  useEffect(() => {
    const id = shown.addListener(({ value }) => { shownNow.current = value; });
    return () => shown.removeListener(id);
  }, [shown]);

  useEffect(() => {
    const plan = glidePlan({ current, duration, playing, shown: shownNow.current, running: running.current });
    if (plan.kind === "keep") return;
    run.current?.stop();
    running.current = false;
    if (plan.kind === "set") { shown.setValue(plan.to); return; }
    if (still) { shown.setValue(playedFraction(current, duration)); return; }
    shown.setValue(plan.from);
    const glide = Animated.timing(shown, { toValue: 1, duration: plan.ms, easing: Easing.linear, useNativeDriver: false });
    run.current = glide;
    running.current = true;
    glide.start(({ finished }) => { if (finished) running.current = false; });
  }, [current, duration, playing, still, shown]);

  useEffect(() => () => run.current?.stop(), []);
  return shown;
}
