import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Platform, View, type StyleProp, type ViewStyle } from "react-native";
import { liftFor } from "./liftMath";

const SHOW = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

/**
 * Keeps what is inside above the on-screen keyboard. It measures where the keyboard starts and where this view ends, so it is right
 * whether Android resizes the window for the keyboard or draws edge to edge, which React Native's own keyboard-avoiding view is not.
 */
export function KeyboardLift({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [lift, setLift] = useState(0);

  useEffect(() => {
    const shown = Keyboard.addListener(SHOW, (event) => {
      const top = event.endCoordinates.screenY;
      box.current?.measureInWindow((_x, y, _width, height) => setLift(liftFor(y + height, top)));
    });
    const hidden = Keyboard.addListener(HIDE, () => setLift(0));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  return <View ref={box} collapsable={false} style={[style, { paddingBottom: lift }]}>{children}</View>;
}
