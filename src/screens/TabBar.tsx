import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Icon, Text, color, space, type IconName } from "../ui";

export type Tab = "home" | "chats" | "orders" | "whatsapp" | "more";
export const TABS: { key: Tab; label: string; icon: IconName; active: IconName }[] = [
  { key: "home", label: "Home", icon: "home", active: "homeFilled" },
  { key: "chats", label: "Chats", icon: "chat", active: "chat" },
  { key: "orders", label: "Orders", icon: "order", active: "orderFilled" },
  { key: "whatsapp", label: "WhatsApp", icon: "phone", active: "phone" },
  { key: "more", label: "More", icon: "menuHorizontal", active: "menuHorizontal" },
];

const ICON_SIZE = 24;
const DOCK_PADDING = 6;
const DOCK_BORDER = 1;
const SLOT_HEIGHT = 54;
const PILL_INSET = 2;
const RISE_MS = 350;
const RISE_FROM = 18;
const useNative = Platform.OS !== "web";

/**
 * The pages, in a floating rounded dock (the way Reelify floats its toolbar). A dark pill glides to the chosen page,
 * which turns white on it. Shopify's own icons, filled where Polaris has a filled one.
 */
export function TabBar({ current, onSelect }: { current: Tab; onSelect: (tab: Tab) => void }) {
  const index = Math.max(0, TABS.findIndex((t) => t.key === current));
  const [slot, setSlot] = useState(0);
  const [placedOnce, setPlacedOnce] = useState(false); // the pill is drawn only once it has its place, so it never flashes at the left edge
  const slide = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: RISE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }).start();
  }, [rise]);

  useEffect(() => {
    if (slot === 0) return;
    if (!placed.current) { slide.setValue(index * slot); placed.current = true; setPlacedOnce(true); return; } // the first time, sit under the chosen page without travelling there
    Animated.spring(slide, { toValue: index * slot, useNativeDriver: useNative, speed: 18, bounciness: 7 }).start();
  }, [index, slot, slide]);

  const measure = (event: LayoutChangeEvent) => setSlot((event.nativeEvent.layout.width - DOCK_BORDER * 2 - DOCK_PADDING * 2) / TABS.length);
  const lift = rise.interpolate({ inputRange: [0, 1], outputRange: [RISE_FROM, 0] });

  return (
    <View style={styles.outer} pointerEvents="box-none">
      <Animated.View style={[styles.dock, { opacity: rise, transform: [{ translateY: lift }] }]} onLayout={measure} accessibilityRole="tablist">
        {placedOnce ? <Animated.View pointerEvents="none" style={[styles.pill, { width: slot - PILL_INSET * 2, transform: [{ translateX: Animated.add(slide, PILL_INSET) }] }]} /> : null}
        {TABS.map((t) => {
          const on = current === t.key;
          return (
            <Pressable key={t.key} onPress={() => onSelect(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} style={({ pressed }) => [styles.tab, pressed && !on && styles.pressed]}>
              <Icon name={on ? t.active : t.icon} size={ICON_SIZE} tint={on ? color.textBrandOnBgFill : color.iconSecondary} />
              <Text variant="bodyXs" weight={on ? "semibold" : "medium"} tone={on ? "default" : "subdued"} style={on ? styles.onLabel : undefined}>{t.label}</Text>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.s300, paddingBottom: space.s200 }, // nothing behind it: the page shows through around the bar
  dock: {
    flexDirection: "row", padding: DOCK_PADDING, borderRadius: 30, backgroundColor: color.bgSurface, borderWidth: DOCK_BORDER, borderColor: color.borderSecondary,
    shadowColor: "#1A1A1A", shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  pill: { position: "absolute", top: DOCK_PADDING, left: DOCK_PADDING, height: SLOT_HEIGHT, borderRadius: 24, backgroundColor: color.bgFillBrand },
  tab: { flex: 1, height: SLOT_HEIGHT, alignItems: "center", justifyContent: "center", gap: space.s025, borderRadius: 24 },
  pressed: { backgroundColor: color.bgSurfaceHover },
  onLabel: { color: color.textBrandOnBgFill },
});
