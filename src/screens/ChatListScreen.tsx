import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import type { Api, ChatListData, ChatSummary } from "../api";
import { chatCountLabel, modeLabel, stampOf } from "../chatFormat";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { stripWhatsapp } from "../whatsappFormat";
import { Avatar, Badge, Button, Icon, IconButton, Row, SearchField, Tabs, Text, color, radius, space, type TabItem, Swap } from "../ui";
import { pageKey, recall, remember } from "../screenCache";
import { ListSkeleton } from "../ui/skeletons";
import { usePulse } from "../usePulse";
import { useScrollMemory } from "../useScrollMemory";
import { Header } from "./parts";
import { dockPad } from "./dock";

const FILTERS: readonly { key: string; label: string }[] = [
  { key: "all", label: "All" }, { key: "today", label: "Today" }, { key: "unread", label: "Unread" }, { key: "human", label: "Needs human" }, { key: "ai", label: "AI" },
  { key: "pinned", label: "Pinned" }, { key: "resolved", label: "Resolved" }, { key: "archived", label: "Archived" },
];
const SEARCH_DEBOUNCE_MS = 300;
const AVATAR_SIZE = 44;

/** The filter and search text live in the parent, so they are still there after opening a chat and coming back. */
export type ListView = { filter: string; typed: string };
type Props = {
  api: Api; session: Session; view: ListView; onViewChange: (view: ListView) => void;
  /** The chat that is open beside the list on a computer. */
  selected?: string;
  onOpen: (waId: string, name: string) => void; /** none on a computer, where that page has its own place at the left */ onPhone?: () => void; onSignedOut: (notice: string) => void;
};
type Load = "loading" | "ready" | "offline" | "problem";

export function ChatListScreen({ api, session, view, onViewChange, selected, onOpen, onPhone, onSignedOut }: Props) {
  const { filter, typed } = view;
  const [query, setQuery] = useState(typed.trim());
  const [data, setData] = useState<ChatListData | null>(() => recall<ChatListData>(pageKey("chats", filter, typed.trim())));
  const [shown, setShown] = useState<{ filter: string; query: string } | null>(() => (data === null ? null : { filter, query: typed.trim() })); // which filter and search the list on screen belongs to
  const [load, setLoad] = useState<Load>(data === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0); // only the newest request may change the screen
  const hasData = useRef(data !== null);
  const scroll = useScrollMemory<ChatSummary>(pageKey("scroll", "chats", filter, query)); // opening a chat and coming back lands where you were, not at the top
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
    if (result.ok) { hasData.current = true; remember(pageKey("chats", filter, query), result); setData(result); setShown({ filter, query }); setLoad("ready"); return; }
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
  // The line under the title counts the chats of the selected tab; it waits for the list that belongs to that tab, so it is never the wrong number.
  const subtitle = data !== null && !stale ? chatCountLabel(filter, data.total, data.chats.length, query !== "")
    : load === "offline" ? "Offline" : load === "problem" ? "Could not load chats" : "Loading chats";
  const tabs: TabItem[] = FILTERS.map((f) => (f.key === "unread" && data !== null ? { ...f, count: unread } : f)); // no number until there is one to show

  return (
    <View style={styles.fill}>
      <Header title="Chats" subtitle={subtitle} right={onPhone ? <IconButton name="settings" label="This phone and store settings" onPress={onPhone} large /> : undefined} />
      <View style={styles.search}>
        <SearchField value={typed} onChangeText={setTyped} placeholder="Search name, number or message" autoCorrect={false} autoCapitalize="none" returnKeyType="search" accessibilityLabel="Search chats" />
      </View>
      <Tabs items={tabs} selected={filter} onSelect={setFilter} />

      <Swap
        ready={data !== null && !stale}
        fallback={(load === "offline" || load === "problem") && stale ? (
          <View style={styles.center}>
            <Text tone="subdued" style={styles.centerText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
            <Button onPress={() => void fetchList(false)}>Try again</Button>
          </View>
        ) : <ListSkeleton />}
      >
        {data !== null && !stale ? (
        <FlatList
          ref={scroll.ref}
          {...scroll.props}
          style={[styles.list, scroll.covered && styles.covered]}
          initialNumToRender={scroll.covered ? data.chats.length : undefined} // coming back: every row is drawn at once, so the list is tall enough to jump to where you were
          data={data.chats}
          extraData={selected}
          keyExtractor={(c) => c.waId}
          renderItem={({ item }) => <ChatRow chat={item} open={item.waId === selected} onPress={() => onOpen(item.waId, item.name)} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchList(true); }} tintColor={color.icon} />}
          ListEmptyComponent={<Text tone="subdued" style={styles.empty}>{query ? "No chats match your search." : filter === "today" ? "No chats have come in today yet." : "No chats here yet."}</Text>}
          contentContainerStyle={[data.chats.length === 0 ? styles.fill : null, dockPad]}
        />
        ) : null}
      </Swap>
    </View>
  );
}

function ChatRow({ chat, open, onPress }: { chat: ChatSummary; open: boolean; onPress: () => void }) {
  const needsYou = chat.aiMode !== "ai";
  const hasUnread = chat.unread > 0;
  return (
    <Row
      leading={<Avatar name={chat.name} size={AVATAR_SIZE} />}
      title={chat.name}
      titleAdornment={chat.pinned ? <Icon name="pinFilled" size={14} tint={color.iconSecondary} /> : undefined}
      topRight={<Text variant="bodyXs" weight={hasUnread ? "semibold" : "regular"} tone={hasUnread ? "default" : "subdued"}>{stampOf(chat.at)}</Text>}
      subtitle={stripWhatsapp(chat.preview) || "No messages yet"}
      bottomRight={hasUnread ? <View style={styles.count}><Text variant="bodyXs" weight="semibold" tone="inverse">{chat.unread > 99 ? "99+" : String(chat.unread)}</Text></View> : undefined}
      footer={needsYou ? <View style={styles.mode}><Badge tone="attention">{modeLabel(chat.aiMode)}</Badge></View> : undefined}
      selected={open}
      onPress={onPress}
      accessibilityLabel={`${chat.name}${hasUnread ? `, ${chat.unread} unread` : ""}${needsYou ? ", needs you" : ""}. ${stripWhatsapp(chat.preview)}`}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  search: { paddingHorizontal: space.s400, paddingBottom: space.s300 },
  list: { backgroundColor: color.bgSurface },
  covered: { opacity: 0 }, // while the list jumps back to where you were, so the jump is never seen
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s400 },
  centerText: { textAlign: "center" },
  empty: { marginTop: space.s800, textAlign: "center" },
  count: { minWidth: 20, height: 20, borderRadius: radius.rfull, backgroundColor: color.bgFillBrand, alignItems: "center", justifyContent: "center", paddingHorizontal: space.s150 },
  mode: { marginTop: space.s050 },
});
