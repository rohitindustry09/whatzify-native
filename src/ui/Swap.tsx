import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { FadeIn } from "./FadeIn";

const SWAP_MS = 260;

/**
 * Shows `fallback` (a loading shape, or why a page could not load) until `ready`, then fades the content in while the fallback fades out,
 * so the two cross over and nothing pops. A page that is ready from the start (opened from memory) simply appears.
 * `children` must be null while not ready, so it never reads data that has not arrived.
 */
export function Swap({ ready, fallback, children }: { ready: boolean; fallback: ReactNode; children: ReactNode }) {
  const startedReady = useRef(ready).current;
  const held = useRef<ReactNode>(fallback); // the last fallback, kept so the loading shape is still there while it fades out
  if (!ready) held.current = fallback;
  const [overlay, setOverlay] = useState(!ready);
  const fade = useRef(new Animated.Value(ready ? 0 : 1)).current;

  useEffect(() => {
    if (!ready) { fade.setValue(1); setOverlay(true); return; }
    const run = Animated.timing(fade, { toValue: 0, duration: SWAP_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start(({ finished }) => { if (finished) setOverlay(false); });
    return () => run.stop();
  }, [ready, fade]);

  return (
    <View style={styles.fill}>
      {ready ? <FadeIn duration={startedReady ? 0 : SWAP_MS}>{children}</FadeIn> : null}
      {overlay ? (
        <Animated.View pointerEvents={ready ? "none" : "auto"} style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          {ready ? held.current : fallback}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
