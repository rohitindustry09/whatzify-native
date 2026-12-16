import { StyleSheet, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { color, radius } from "./tokens";

/** A Polaris icon on a small rounded grey tile, the way settings lists lead each row. */
export function IconTile({ name, size = 36, tint = color.icon }: { name: IconName; size?: number; tint?: string }) {
  return (
    <View style={[styles.tile, { width: size, height: size }]}>
      <Icon name={name} size={20} tint={tint} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { borderRadius: radius.r200, backgroundColor: color.bgFillSecondary, alignItems: "center", justifyContent: "center" } });
