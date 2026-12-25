import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** True while the phone asks apps not to move things. */
export function useStillness(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setStill(on); }).catch(() => undefined);
    const hear = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => { live = false; hear.remove(); };
  }, []);
  return still;
}
