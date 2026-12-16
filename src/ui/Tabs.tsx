import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { FadeIn } from "./FadeIn";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

export type TabItem = { key: string; label: string; count?: number };

type Slot = { x: number; w: number };

const SLIDE_MS = 260;
const SPREAD_UP_TO = 3; // up to this many tabs share the width equally; more scroll sideways
const TAB_HEIGHT = 36; // plus the track's padding this is the 44 you can tap
const TRACK_PADDING = 4;
const WHITE_ON_DARK = "rgba(255, 255, 255, 0.22)";

/**
 * Tabs in the BundleBee way: a rounded track with a dark pill that slides to the tab you pick.
 * Few tabs share the width; many scroll sideways and the chosen one is brought into view.
 * `onCard` is for tabs placed on a white card, where the track turns grey so it still shows.
 */
export function Tabs({ items, selected, onSelect, onCard = false }: { items: readonly TabItem[]; selected: string; onSelect: (key: string) => void; onCard?: boolean }) {
  const [slots, setSlots] = useState<Record<string, Slot>>({});
  const [viewport, setViewport] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const lastCounts = useRef<Record<string, number>>({}); // a number is kept while its page refreshes, so it changes in place and never disappears
  const spread = items.length <= SPREAD_UP_TO;
  const slot = slots[selected];
  const slotX = slot?.x;
  const slotW = slot?.w;

  useEffect(() => {
    if (slotX === undefined || slotW === undefined) return;
    const first = !placed.current;
    placed.current = true;
    if (first) {
      left.setValue(slotX);
      width.setValue(slotW);
    } else {
      const motion = { duration: SLIDE_MS, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false };
      Animated.parallel([Animated.timing(left, { ...motion, toValue: slotX }), Animated.timing(width, { ...motion, toValue: slotW })]).start();
    }
    if (!spread && viewport > 0) scroller.current?.scrollTo({ x: Math.max(0, slotX + slotW / 2 - viewport / 2), animated: !first });
  }, [slotX, slotW, spread, viewport, left, width]);

  const measured = (key: string) => (event: LayoutChangeEvent) => {
    const { x, width: w } = event.nativeEvent.layout;
    setSlots((now) => (now[key]?.x === x && now[key]?.w === w ? now : { ...now, [key]: { x, w } }));
  };

  return (
    <View style={[styles.outer, onCard && styles.outerOnCard]}>
      <View style={[styles.track, onCard && styles.trackOnCard]}>
        <ScrollView
          ref={scroller} horizontal showsHorizontalScrollIndicator={false} scrollEnabled={!spread} onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
          contentContainerStyle={spread ? styles.spread : undefined} accessibilityRole="tablist"
        >
          <View style={[styles.row, spread && styles.rowSpread]}>
            {slot ? <Animated.View pointerEvents="none" style={[styles.thumb, { left, width }]} /> : null}
            {items.map((t) => {
              const on = t.key === selected;
              if (t.count !== undefined) lastCounts.current[t.key] = t.count;
              const count = t.count ?? lastCounts.current[t.key];
              return (
                <Pressable
                  key={t.key} onPress={() => onSelect(t.key)} onLayout={measured(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                  style={[styles.tab, spread && styles.tabSpread]}
                >
                  <Text variant="bodyMd" weight="medium" tone={on ? "inverse" : "subdued"}>{t.label}</Text>
                  {count !== undefined ? (
                    <FadeIn style={styles.countFade}>
                      <View style={[styles.count, on && styles.countOn]}>
                        <Text variant="bodyXs" weight="medium" tone={on ? "inverse" : "subdued"}>{count > 99 ? "99+" : String(count)}</Text>
                      </View>
                    </FadeIn>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { paddingHorizontal: space.s400, paddingBottom: space.s200 },
  outerOnCard: { paddingTop: space.s200 },
  track: { padding: TRACK_PADDING, borderRadius: radius.rfull, backgroundColor: color.bgSurface, borderWidth: 1, borderColor: color.border },
  trackOnCard: { backgroundColor: color.bg, borderColor: color.bg },
  spread: { flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "stretch" },
  rowSpread: { flexGrow: 1 },
  thumb: {
    position: "absolute", top: 0, bottom: 0, borderRadius: radius.rfull, backgroundColor: color.bgFillBrand,
    shadowColor: "#000000", shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  tab: { minHeight: TAB_HEIGHT, paddingHorizontal: space.s400, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s150 },
  tabSpread: { flex: 1, paddingHorizontal: space.s200 },
  count: { minWidth: 20, height: 20, borderRadius: radius.rfull, paddingHorizontal: space.s150, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillTransparentSecondary },
  countOn: { backgroundColor: WHITE_ON_DARK },
  countFade: { flex: 0 },
});
