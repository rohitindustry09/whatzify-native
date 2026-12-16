import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Dimensions, Easing, Platform, StyleSheet, View } from "react-native";
import { motionReduced } from "./SlideStage";
import { color } from "./tokens";

const SLIDE_MS = 300;

/**
 * A page that slides in over the one underneath from the right, and slides back out, without the page underneath ever being
 * unmounted. That keeps a half-written reply and the scroll position of the chat while you look at the customer.
 */
export function SlideOver({ visible, children }: { visible: boolean; children: ReactNode }) {
  const [width, setWidth] = useState(() => Dimensions.get("window").width);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [mounted, setMounted] = useState(visible);
  const last = useRef<ReactNode>(children);
  if (visible) last.current = children; // while it slides away it keeps showing what it showed

  useEffect(() => {
    if (visible) setMounted(true);
    const run = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: motionReduced() ? 0 : SLIDE_MS,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    run.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => run.stop();
  }, [visible, progress]);

  if (!mounted) return null;
  const x = progress.interpolate({ inputRange: [0, 1], outputRange: [width, 0] });
  return (
    <Animated.View style={[styles.layer, { transform: [{ translateX: x }] }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} pointerEvents={visible ? "auto" : "none"}>
      <View style={styles.fill}>{visible ? children : last.current}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.bg },
  fill: { flex: 1 },
});
