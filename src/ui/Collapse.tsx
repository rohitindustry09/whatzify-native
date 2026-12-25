import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useStillness } from "./useStillness";

const FOLD_MS = 200;

/** Folds its content away, or back open, so what is below glides up or down instead of jumping. At rest it adds nothing: no fixed height when open, no content when closed. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const still = useStillness();
  const [settled, setSettled] = useState(open);
  const [height, setHeight] = useState(0);
  const at = useRef(new Animated.Value(open ? 1 : 0)).current;
  const moving = settled !== open;
  useEffect(() => {
    if (!moving) { at.setValue(open ? 1 : 0); return undefined; }
    if (still) { setSettled(open); return undefined; }
    const fold = Animated.timing(at, { toValue: open ? 1 : 0, duration: FOLD_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }); // a height cannot use the native driver
    fold.start(({ finished }) => { if (finished) setSettled(open); });
    return () => fold.stop();
  }, [open, moving, still, at]);

  if (!open && !moving) return null;
  return (
    <Animated.View style={moving ? [styles.folding, { height: Animated.multiply(at, height), opacity: at }] : null}>
      <View style={moving ? styles.content : null} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  folding: { overflow: "hidden" },
  content: { position: "absolute", top: 0, left: 0, right: 0 }, // keeps its own height, so it can be measured while the outside folds
});
