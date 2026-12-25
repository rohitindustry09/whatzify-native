import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { BannerMemory, BannerView } from "../bannerMemory";
import { bannerMemory } from "../bannerStore";
import { Collapse } from "../ui/Collapse";
import { Icon } from "../ui/Icon";
import { Text } from "../ui/Text";
import { BANNER_STYLES } from "../ui/tones";
import { radius, space, TOUCH } from "../ui/tokens";

const s = BANNER_STYLES.warning;

/**
 * Why this chat needs you. Tap it to make it one slim line (tap again to open it), or close it with the ×. The phone remembers that for this chat
 * until there is a new reason. It changes nothing else: the AI stays paused and the chat stays under "Needs human".
 */
export function NeedsYou({ waId, reason, memory = bannerMemory }: { waId: string; reason: string; memory?: BannerMemory }) {
  const [view, setView] = useState<BannerView | null>(null); // null until the phone has said what you chose before, so a closed banner never flashes
  const [text, setText] = useState(reason); // the last reason stays readable while the banner folds away
  useEffect(() => {
    let live = true;
    if (reason) setText(reason);
    void memory.ready().then(() => {
      if (!live) return;
      if (!reason) void memory.settled(waId);
      setView(reason ? memory.viewOf(waId, reason) : "closed");
    });
    return () => { live = false; };
  }, [memory, waId, reason]);
  const look = useRef<BannerView>("open"); // while it folds away it keeps the size it had
  if (view === "open" || view === "small") look.current = view;
  if (view === null) return null;

  const choose = (next: BannerView) => { setView(next); void memory.choose(waId, reason, next); };
  const small = look.current === "small";
  return (
    <Collapse open={view !== "closed"}>
      <View style={styles.space}>
        <View style={styles.banner}>
          <View style={styles.top}>
            <Pressable
              onPress={() => choose(small ? "open" : "small")} accessibilityRole="button" accessibilityState={{ expanded: !small }}
              accessibilityLabel={`Needs you: ${text}`} accessibilityHint={small ? "Opens this notice" : "Makes this notice smaller"} style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
            >
              <Icon name={s.iconName} size={20} tint={s.icon} />
              <Text variant="bodyMd" weight="semibold" style={styles.title} numberOfLines={1}>
                Needs you{small ? <Text variant="bodyMd" style={styles.ink}>{` · ${text}`}</Text> : null}
              </Text>
              <Icon name={small ? "chevronDown" : "chevronUp"} size={20} tint={s.icon} />
            </Pressable>
            <Pressable onPress={() => choose("closed")} accessibilityRole="button" accessibilityLabel="Close this notice" style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Icon name="x" size={20} tint={s.icon} />
            </Pressable>
          </View>
          <Collapse open={!small}>
            <View style={styles.reason}><Text variant="bodyMd" style={styles.ink}>{text}</Text></View>
          </Collapse>
        </View>
      </View>
    </Collapse>
  );
}

const styles = StyleSheet.create({
  space: { paddingHorizontal: space.s300, paddingTop: space.s300 },
  banner: { backgroundColor: s.bg, borderColor: s.border, borderWidth: 1, borderRadius: radius.r300, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center" },
  toggle: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s300, minHeight: TOUCH, paddingLeft: space.s400, paddingRight: space.s200 },
  title: { flex: 1, color: s.ink },
  ink: { color: s.ink },
  close: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  reason: { paddingLeft: space.s400 + 20 + space.s300, paddingRight: space.s400, paddingBottom: space.s300 }, // under the title, past the icon
});
