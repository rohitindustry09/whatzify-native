import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

const FADE_MS = 240;

/** Fades what it holds in when it first appears, so content replacing a loading shape arrives smoothly and never pops. It fills the space it is given. */
export function FadeIn({ children, style, duration = FADE_MS }: { children: ReactNode; style?: StyleProp<ViewStyle>; duration?: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(opacity, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [opacity, duration]);
  return <Animated.View style={[{ flex: 1 }, style, { opacity }]}>{children}</Animated.View>;
}
