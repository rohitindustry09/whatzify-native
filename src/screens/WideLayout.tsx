import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, Text, color, space } from "../ui";
import { SideNav, type Place } from "./SideNav";

const LIST_WIDTH = 360;
const PAGE_WIDTH = 860; // a page's cards stay readable instead of stretching across the whole screen

/** The desktop program's frame: every page at the left, the chosen one beside it. */
export function WideLayout({ current, shop, onSelect, banner, children }: { current: Place; shop: string; onSelect: (place: Place) => void; banner?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.frame}>
      <SideNav current={current} shop={shop} onSelect={onSelect} />
      <View style={styles.main}>{banner}{children}</View>
    </View>
  );
}

/** The list stays beside the open chat, so you never lose your place in it. */
export function SideBySide({ list, chat }: { list: ReactNode; chat: ReactNode | null }) {
  return (
    <View style={styles.panes}>
      <View style={styles.list}>{list}</View>
      <View style={styles.chat}>
        {chat ?? (
          <View style={styles.empty}>
            <Icon name="chat" size={32} tint={color.iconSecondary} />
            <Text variant="bodyMd" tone="subdued">Choose a chat to read it here.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function OnePage({ children }: { children: ReactNode }) {
  return <View style={styles.page}>{children}</View>;
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: "row", backgroundColor: color.bg },
  main: { flex: 1, minWidth: 0 },
  panes: { flex: 1, flexDirection: "row", minHeight: 0 },
  list: { width: LIST_WIDTH, borderRightWidth: 1, borderRightColor: color.border },
  chat: { flex: 1, minWidth: 0 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.s300 },
  page: { flex: 1, width: "100%", maxWidth: PAGE_WIDTH, alignSelf: "center" },
});
