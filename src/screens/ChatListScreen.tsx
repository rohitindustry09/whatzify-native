import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api, ChatListData, ChatSummary } from "../api";
import { modeLabel, stampOf } from "../chatFormat";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { usePulse } from "../usePulse";

const FILTERS = [
  ["all", "All"], ["unread", "Unread"], ["human", "Needs human"], ["ai", "AI"], ["pinned", "Pinned"], ["resolved", "Resolved"], ["archived", "Archived"],
] as const;
const SEARCH_DEBOUNCE_MS = 300;

/** The filter and search text live in the parent, so they are still there after opening a chat and coming back. */
export type ListView = { filter: string; typed: string };
type Props = {
  api: Api; session: Session; view: ListView; onViewChange: (view: ListView) => void;
  onOpen: (waId: string) => void; onPhone: () => void; onSignedOut: (notice: string) => void;
};
type Load = "loading" | "ready" | "offline" | "problem";

export function ChatListScreen({ api, session, view, onViewChange, onOpen, onPhone, onSignedOut }: Props) {
  const { filter, typed } = view;
  const [query, setQuery] = useState(typed.trim());
  const [data, setData] = useState<ChatListData | null>(null);
  const [shown, setShown] = useState<{ filter: string; query: string } | null>(null); // which filter and search the list on screen belongs to
  const [load, setLoad] = useState<Load>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0); // only the newest request may change the screen
  const hasData = useRef(false);
  const setFilter = (next: string) => onViewChange({ filter: next, typed });
  const setTyped = (next: string) => onViewChange({ filter, typed: next });

  useEffect(() => {
    const t = setTimeout(() => setQuery(typed.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [typed]);

  const fetchList = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.chats(session.token, filter, query);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) { hasData.current = true; setData(result); setShown({ filter, query }); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (!quiet || !hasData.current) setLoad(result.reason === "network" ? "offline" : "problem"); // a quiet refresh never replaces chats already on screen
  }, [api, session.token, filter, query, onSignedOut]);

  useEffect(() => {
    void fetchList(false);
    return () => { latest.current++; };
  }, [fetchList]);

  usePulse(api, session.token, () => void fetchList(true), (reason) => { if (reason === "unauthorized") onSignedOut(pairMessage({ ok: false, reason })); });

  const unread = data?.totalUnread ?? 0;
  // The list on screen answers a different filter or search than the one selected: show the loading or error state, not old rows.
  const stale = shown === null || shown.filter !== filter || shown.query !== query;

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">Chats{unread > 0 ? ` (${unread})` : ""}</Text>
          <Pressable onPress={onPhone} accessibilityRole="button" accessibilityLabel="This phone and store settings" style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Text style={styles.iconText}>⚙︎</Text>
          </Pressable>
        </View>
        <Text style={styles.shop}>{session.shop}</Text>
        <TextInput
          style={styles.search} value={typed} onChangeText={setTyped} placeholder="Search name, number or message" placeholderTextColor={colors.muted}
          autoCorrect={false} autoCapitalize="none" returnKeyType="search" clearButtonMode="while-editing" accessibilityLabel="Search chats"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map(([key, label]) => (
            <Pressable key={key} onPress={() => setFilter(key)} accessibilityRole="button" accessibilityState={{ selected: filter === key }} style={[styles.chip, filter === key && styles.chipOn]}>
              <Text style={[styles.chipText, filter === key && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {load === "loading" && stale ? <ActivityIndicator style={styles.center} color={colors.accent} /> : null}
      {(load === "offline" || load === "problem") && stale ? (
        <View style={styles.center}>
          <Text style={styles.stateText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
          <Pressable onPress={() => void fetchList(false)} accessibilityRole="button" style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : null}

      {data !== null && !stale ? (
        <FlatList
          data={data.chats}
          keyExtractor={(c) => c.waId}
          renderItem={({ item }) => <Row chat={item} onPress={() => onOpen(item.waId)} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchList(true); }} tintColor={colors.accent} />}
          ListEmptyComponent={<Text style={[styles.stateText, styles.empty]}>{query ? "No chats match your search." : "No chats here yet."}</Text>}
          contentContainerStyle={data.chats.length === 0 ? styles.fill : undefined}
        />
      ) : null}
    </View>
  );
}

function Row({ chat, onPress }: { chat: ChatSummary; onPress: () => void }) {
  const needsYou = chat.aiMode !== "ai";
  return (
    <Pressable
      onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${chat.name}${chat.unread ? `, ${chat.unread} unread` : ""}${needsYou ? ", needs you" : ""}. ${chat.preview}`}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.avatar}><Text style={styles.avatarText}>{(chat.name.replace(/^\+/, "")[0] ?? "?").toUpperCase()}</Text></View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.name} numberOfLines={1}>{chat.pinned ? "📌 " : ""}{chat.name}</Text>
          <Text style={[styles.time, chat.unread > 0 && styles.timeUnread]}>{stampOf(chat.at)}</Text>
        </View>
        <View style={styles.rowTop}>
          <Text style={styles.preview} numberOfLines={1}>{chat.preview || "No messages yet"}</Text>
          {chat.unread > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{chat.unread > 99 ? "99+" : chat.unread}</Text></View> : null}
        </View>
        {needsYou ? <Text style={styles.mode}>{modeLabel(chat.aiMode)}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  header: { padding: space.m, gap: space.s, borderBottomColor: colors.line, borderBottomWidth: 1, backgroundColor: colors.card },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: colors.ink, fontSize: 26, fontWeight: "700" },
  shop: { color: colors.muted, fontSize: 12, marginTop: -4 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderColor: colors.line, borderWidth: 1 },
  iconText: { color: colors.ink, fontSize: 20 },
  search: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: space.m, paddingVertical: 10, fontSize: 15, color: colors.ink },
  chips: { gap: space.s, paddingVertical: 2 },
  chip: { borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextOn: { color: colors.accentInk },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.l, gap: space.m },
  stateText: { color: colors.muted, fontSize: 15, textAlign: "center" },
  empty: { marginTop: space.xl },
  retry: { borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: space.l },
  retryText: { color: colors.ink, fontWeight: "600" },
  row: { flexDirection: "row", gap: space.m, padding: space.m, borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth, backgroundColor: colors.paper },
  rowPressed: { backgroundColor: colors.okSoft },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.okSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.accent, fontSize: 18, fontWeight: "700" },
  rowBody: { flex: 1, gap: 2 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s },
  name: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: "600" },
  time: { color: colors.muted, fontSize: 12 },
  timeUnread: { color: colors.accent, fontWeight: "700" },
  preview: { flex: 1, color: colors.muted, fontSize: 14 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  badgeText: { color: colors.accentInk, fontSize: 12, fontWeight: "700" },
  mode: { color: colors.danger, fontSize: 12, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});
