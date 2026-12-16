import Svg, { Path } from "react-native-svg";
import { ICON_PATHS, type IconName } from "./iconPaths.generated";
import { color } from "./tokens";

export type { IconName };
const GRID = 20;

/** One of Shopify's own Polaris icons, drawn from its outline. Decorative: the control around it carries the label. */
export function Icon({ name, size = 20, tint = color.icon }: { name: IconName; size?: number; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ICON_PATHS[name].map((p, i) => <Path key={i} d={p.d} fill={tint} fillRule={p.evenodd ? "evenodd" : "nonzero"} />)}
    </Svg>
  );
}
