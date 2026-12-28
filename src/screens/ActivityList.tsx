import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import type { Api, AutomationLog } from "../api";
import { ACTIVITY_FILTERS, activityEmpty, activityStatus, canOpenChat, mergeActivity } from "../activityFormat";
import { pairMessage } from "../messages";
import { shortWhen } from "../pageFormat";
import { pageKey, recall, remember } from "../screenCache";
import type { Session } from "../session";
import { useScrollMemory } from "../useScrollMemory";
import { Button, Card, FilterPills, Row, Swap, Text, color, dialog, space } from "../ui";
import { CardsSkeleton } from "../ui/skeletons";
import { LoadState, Pill, type Load } from "./parts";
import { dockPad } from "./dock";

type Feed = { kind: string; items: AutomationLog[]; next: string | null };
type Props = {
  api: Api; session: Session; busy: boolean;
  /** Sends a failed message again; true when it went. */
  onRetry: (id: string) => Promise<boolean>;
  onOpenChat: (waId: string) => void;
  onSignedOut: (notice: string) => void;
};
/** "load": show a loading shape. "keep": refresh quietly and keep the older rows already loaded. "reset": refresh quietly and start from the newest page. */
type Mode = "load" | "keep" | "reset";

const KIND_KEY = pageKey("activity", "kind"); // which tab was open, remembered so coming back from a chat finds it
const feedKey = (kind: string) => pageKey("activity", "feed", kind);

/** Everything the automations and the review requests sent, newest first, in pages, with a tab per kind of message. A card opens its chat. */
export function ActivityList({ api, session, busy, onRetry, onOpenChat, onSignedOut }: Props) {
  const first = useRef(recall<string>(KIND_KEY) ?? "all").current;
  const [kind, setKind] = useState(first);
  const [feed, setFeed] = useState<Feed | null>(() => recall<Feed>(feedKey(first)));
  const [load, setLoad] = useState<Load>(feed === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const [older, setOlder] = useState<"idle" | "loading" | "failed">("idle");
  const latest = useRef(0); // only the newest request may change the screen
  const olderBusy = useRef(false);
  const scroll = useScrollMemory<AutomationLog>(pageKey("scroll", "activity", kind));
  const current = feed !== null && feed.kind === kind ? feed : null;

  const fetchFirst = useCallback(async (mode: Mode) => {
    const mine = ++latest.current;
    if (mode === "load") setLoad("loading");
    const result = await api.activity(session.token, kind, null);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) {
      const cached = mode === "keep" ? recall<Feed>(feedKey(kind)) : null;
      const next: Feed = mergeActivity({ kind, items: result.items, next: result.next }, cached);
      remember(feedKey(kind), next);
      setFeed(next);
      setOlder("idle");
      setLoad("ready");
      return;
    }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (mode === "load" || recall<Feed>(feedKey(kind)) === null) setLoad(result.reason === "network" ? "offline" : "problem"); // a quiet refresh never replaces rows already shown
  }, [api, session.token, kind, onSignedOut]);

  useEffect(() => {
    void fetchFirst(recall<Feed>(feedKey(kind)) === null ? "load" : "keep");
    return () => { latest.current++; };
  }, [fetchFirst, kind]);

  const loadOlder = useCallback(async () => {
    if (current === null || current.next === null || olderBusy.current) return;
    olderBusy.current = true;
    setOlder("loading");
    const mine = latest.current; // a refresh, or another tab, started meanwhile means this answer is no longer wanted
    const result = await api.activity(session.token, kind, current.next);
    olderBusy.current = false;
    if (mine !== latest.current) return;
    if (!result.ok) {
      if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      setOlder("failed");
      return;
    }
    const have = new Set(current.items.map((i) => i.id));
    const next: Feed = { kind, items: [...current.items, ...result.items.filter((i) => !have.has(i.id))], next: result.next };
    remember(feedKey(kind), next);
    setFeed(next);
    setOlder("idle");
  }, [api, session.token, kind, current, onSignedOut]);

  const choose = (next: string) => {
    if (next === kind) return;
    remember(KIND_KEY, next);
    const cached = recall<Feed>(feedKey(next));
    setKind(next);
    setFeed(cached);
    setLoad(cached === null ? "loading" : "ready");
    setOlder("idle");
    olderBusy.current = false;
  };

  const resend = async (id: string) => { if (await onRetry(id)) void fetchFirst("reset"); };

  return (
    <View style={styles.fill}>
      <View style={styles.filters}><FilterPills items={ACTIVITY_FILTERS} selected={kind} onSelect={choose} /></View>
      <Swap ready={current !== null} fallback={<LoadState load={load} onRetry={() => void fetchFirst("load")} skeleton={<CardsSkeleton cards={4} lines={2} />} />}>
        {current === null ? null : (
          <FlatList
            ref={scroll.ref}
            {...scroll.props}
            style={scroll.covered ? styles.covered : undefined}
            initialNumToRender={scroll.covered ? current.items.length : undefined} // coming back: every row is drawn at once, so the list is tall enough to jump to where you were
            data={current.items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.list, dockPad]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchFirst("reset"); }} tintColor={color.icon} />}
            onEndReachedThreshold={0.6}
            onEndReached={() => { if (older === "idle") void loadOlder(); }}
            ListEmptyComponent={<Text tone="subdued" style={styles.empty}>{activityEmpty(kind)}</Text>}
            ListFooterComponent={<Footer count={current.items.length} more={current.next !== null} state={older} onMore={() => void loadOlder()} />}
            renderItem={({ item }) => <ActivityCard item={item} busy={busy} onOpen={onOpenChat} onResend={resend} />}
          />
        )}
      </Swap>
    </View>
  );
}

function ActivityCard({ item, busy, onOpen, onResend }: { item: AutomationLog; busy: boolean; onOpen: (waId: string) => void; onResend: (id: string) => Promise<void> }) {
  const status = activityStatus(item.status, item.detail, item.why);
  const open = canOpenChat(item.to);
  const canResend = item.status === "FAILED" && item.kind !== "review"; // a review request is sent again from Shopify admin
  const when = shortWhen(item.at);
  const second = [item.order, when, item.to ? `+${item.to}` : ""].filter(Boolean).join(" · ");
  return (
    <Card padded={false}>
      <Row
        title={item.title}
        topRight={<Pill tone={status.tone}>{status.label}</Pill>}
        subtitle={second}
        subtitleLines={2}
        footer={status.note ? <Text variant="bodySm" tone="subdued">{status.note}</Text> : undefined}
        onPress={open ? () => onOpen(item.to) : undefined}
        chevron={open}
        divider={false}
        accessibilityLabel={`${item.title}${item.order ? ` ${item.order}` : ""}, ${status.label}, ${when}.${open ? " Opens the chat." : ""}`}
      />
      {canResend ? (
        <View style={styles.resend}>
          <Button disabled={busy} onPress={() => dialog("Send this message again?", "The customer will get the same message.", [{ text: "Cancel", style: "cancel" }, { text: "Send", onPress: () => void onResend(item.id) }])}>Send again</Button>
        </View>
      ) : null}
    </Card>
  );
}

function Footer({ count, more, state, onMore }: { count: number; more: boolean; state: "idle" | "loading" | "failed"; onMore: () => void }) {
  if (count === 0) return null;
  if (state === "loading") return <Text tone="subdued" style={styles.footerText}>Loading older messages…</Text>;
  if (state === "failed") return (
    <View style={styles.footerBox}>
      <Text tone="subdued" style={styles.footerText}>Could not load older messages.</Text>
      <Button onPress={onMore}>Try again</Button>
    </View>
  );
  if (more) return <View style={styles.footerBox}><Button onPress={onMore}>Show older messages</Button></View>;
  return <Text tone="subdued" style={styles.footerText}>That is everything. {count} {count === 1 ? "message" : "messages"} in all.</Text>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  filters: { paddingHorizontal: space.s400, paddingTop: space.s100 },
  list: { padding: space.s400, gap: space.s300 },
  covered: { opacity: 0 }, // while the list jumps back to where you were, so the jump is never seen
  empty: { textAlign: "center", marginTop: space.s800 },
  resend: { alignSelf: "flex-start", paddingHorizontal: space.s400, paddingBottom: space.s300 }, // below the tappable row, never inside it
  footerBox: { alignItems: "center", gap: space.s200, paddingVertical: space.s200 },
  footerText: { textAlign: "center", paddingVertical: space.s300 },
});
