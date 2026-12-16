import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Dimensions, Easing, Platform, StyleSheet, View } from "react-native";
import { color } from "./tokens";
import { slideBetween, type Route, type Slide } from "./slide";

const SLIDE_MS = 300;
const GUARD_MS = SLIDE_MS + 250; // if the animation never reports back, the old screen is still removed, so touches are never left blocked

type Leaving = { route: Route; node: ReactNode; slide: Slide };

let reducedMotion = false;
AccessibilityInfo.isReduceMotionEnabled().then((on) => { reducedMotion = on; }).catch(() => undefined);
AccessibilityInfo.addEventListener("reduceMotionChanged", (on) => { reducedMotion = on; });

/** Whether the phone is set to reduce motion, so other moving parts can skip their animation too. */
export const motionReduced = (): boolean => reducedMotion;

/**
 * Shows one screen and, when `route` changes, slides the next one in while the old one slides out.
 * The old screen is kept alive for the length of the slide, so it never blinks or reloads on its way out.
 * Whoever uses it passes the screen for the current route as `children`.
 */
export function SlideStage({ route, children }: { route: Route; children: ReactNode }) {
  const [width, setWidth] = useState(() => Dimensions.get("window").width);
  const progress = useRef(new Animated.Value(1)).current;
  const lastNode = useRef<ReactNode>(children);
  const [now, setNow] = useState<{ route: Route; leaving: Leaving | null }>({ route, leaving: null });

  if (now.route.key !== route.key) {
    // The route changed during this render: remember the old screen as it was, and start from the new one.
    const slide = reducedMotion ? null : slideBetween(now.route, route);
    setNow({ route, leaving: slide ? { route: now.route, node: lastNode.current, slide } : null });
  }
  lastNode.current = children;

  const leaving = now.leaving;
  const leavingKey = leaving?.route.key ?? null;
  useLayoutEffect(() => {
    if (leavingKey === null) return;
    progress.setValue(0); // before anything is drawn, so the new screen never shows at its end position first
    const run = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: Platform.OS !== "web" });
    const finish = () => setNow((state) => (state.leaving?.route.key === leavingKey ? { ...state, leaving: null } : state));
    run.start(({ finished }) => { if (finished) finish(); });
    const guard = setTimeout(finish, GUARD_MS);
    return () => { run.stop(); clearTimeout(guard); };
  }, [leavingKey, progress]);

  useEffect(() => { // a finished slide must not leave the screen offset if the component is reused
    if (leavingKey === null) progress.setValue(1);
  }, [leavingKey, progress]);

  const move = (from: number, to: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [from * width, to * width] });

  return (
    <View style={styles.stage} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} pointerEvents={leaving ? "none" : "auto"}>
      {leaving ? (
        <Animated.View key={leaving.route.key} style={[styles.layer, { zIndex: leaving.slide.enterOnTop ? 1 : 2, transform: [{ translateX: move(0, leaving.slide.leaveTo) }] }]}>
          {leaving.node}
        </Animated.View>
      ) : null}
      <Animated.View
        key={now.route.key}
        style={[styles.layer, leaving ? { zIndex: leaving.slide.enterOnTop ? 2 : 1, transform: [{ translateX: move(leaving.slide.enterFrom, 0) }] } : null]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: "hidden", backgroundColor: color.bg },
  layer: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.bg },
});
