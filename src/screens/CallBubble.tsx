import { StyleSheet, View } from "react-native";
import { Icon, Text, color, radius, space } from "../ui";
import { callStampOf, type ChatCall } from "../calls";

const ICON_BOX = 36;

/** A WhatsApp call, in its place between the messages: on the customer's side when they called, on yours when you did. */
export function CallBubble({ call }: { call: ChatCall }) {
  const when = callStampOf(call.at);
  return (
    <View style={[styles.row, call.incoming ? styles.left : styles.right]}>
      <View
        accessible accessibilityLabel={[call.title, call.detail, when].filter(Boolean).join(", ")}
        style={[styles.bubble, call.incoming ? styles.theirs : styles.mine]}
      >
        <View style={[styles.icon, { backgroundColor: call.missed ? color.bgSurfaceCritical : call.incoming ? color.bg : color.bgSurface }]}>
          <Icon name={call.incoming ? "phoneIn" : "phoneOut"} size={20} tint={call.missed ? color.iconCritical : color.icon} />
        </View>
        <View style={styles.words}>
          <Text variant="bodyMd" weight="semibold" tone={call.missed ? "critical" : undefined}>{call.title}</Text>
          <Text variant="bodySm" tone="subdued">{[call.detail, when].filter(Boolean).join(" · ")}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  left: { justifyContent: "flex-start" },
  right: { justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", flexDirection: "row", alignItems: "center", gap: space.s200, borderRadius: radius.r300, paddingLeft: space.s200, paddingRight: space.s300, paddingVertical: space.s200 },
  theirs: { backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1, borderBottomLeftRadius: radius.r100 },
  mine: { backgroundColor: color.bubbleMine, borderBottomRightRadius: radius.r100 },
  icon: { width: ICON_BOX, height: ICON_BOX, borderRadius: ICON_BOX / 2, alignItems: "center", justifyContent: "center" },
  words: { flexShrink: 1 },
});
