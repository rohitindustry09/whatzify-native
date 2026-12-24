import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

const FADE_MS = 240;

/** Fades what it holds in when it first appears, so content replacing a loading shape arrives smoothly and never pops. It fills the space it is given, unless `fill` is false: then it is only as tall as what it holds. */
export function FadeIn({ children, style, duration = FADE_MS, fill = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; duration?: number; fill?: boolean }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(opacity, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [opacity, duration]);
  return <Animated.View style={[fill ? { flex: 1 } : null, style, { opacity }]}>{children}</Animated.View>;
}
