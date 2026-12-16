import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api, OrderIntent, OrderRow, OrdersData } from "../api";
import { pairMessage } from "../messages";
import { ORDER_PERIODS, ORDER_TABS, autoLabel, autoTone, orderSendNotice, periodName } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, Pill, common, type Load } from "./parts";

const SEARCH_DEBOUNCE_MS = 400;
type Props = { api: Api; session: Session; onSignedOut: (notice: string) => void };
type Filters = { status: string; days: number | null; typed: string };

/** The Shopify Orders page: recent orders, what was messaged about each, and buttons to send those messages again. */
export function OrdersScreen({ api, session, onSignedOut }: Props) {
  const [filters, setFilters] = useState<Filters>({ status: "all", days: 7, typed: "" });
  const [query, setQuery] = useState("");
  const [data, setData] = useState<OrdersData | null>(null);
  const [shown, setShown] = useState<Filters | null>(null); // the filters the rows on screen belong to
  const [load, setLoad] = useState<Load>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const latest = useRef(0);
  const sending = useRef(false);
  const hasData = useRef(false);
  const confirming = useRef(false); // one "Send?" dialog at a time, so two cannot both be confirmed
  const refetch = useRef<(quiet: boolean) => Promise<void>>(async () => {}); // always the newest fetch, even from a dialog opened earlier

  useEffect(() => {
    const t = setTimeout(() => setQuery(filters.typed.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [filters.typed]);

  const fetchOrders = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const asked = { status: filters.status, days: filters.days, typed: query };
    const result = await api.orders(session.token, { q: query, days: filters.days, status: filters.status });
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) { hasData.current = true; setData(result); setShown(asked); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (!quiet || !hasData.current) setLoad(result.reason === "network" ? "offline" : "problem");
  }, [api, session.token, filters.status, filters.days, query, onSignedOut]);

  refetch.current = fetchOrders;
  useEffect(() => {
    void fetchOrders(false);
    return () => { latest.current++; };
  }, [fetchOrders]);

  const send = async (order: OrderRow, intent: OrderIntent) => {
    if (sending.current) { setNotice({ text: "Wait for the message in progress to finish.", ok: false }); return; }
    sending.current = true;
    setBusy(order.id);
    try {
      const result = await api.orderAction(session.token, intent, order.id);
      if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      setNotice({ text: orderSendNotice(result), ok: result.ok });
      if (result.ok || (!result.ok && result.reason === "refused")) void refetch.current(true); // the order's badges change
    } finally {
      sending.current = false;
      setBusy(null);
    }
  };

  const confirmSend = (order: OrderRow, intent: OrderIntent) => {
    if (confirming.current || sending.current) return;
    confirming.current = true;
    const what = intent === "send_confirmation" ? "order confirmation" : "shipping update";
    Alert.alert(`Send the ${what}?`, `${order.customer} will get a WhatsApp message about ${order.name}.`, [
      { text: "Cancel", style: "cancel", onPress: () => { confirming.current = false; } },
      { text: "Send", onPress: () => { confirming.current = false; void send(order, intent); } },
    ], { onDismiss: () => { confirming.current = false; } });
  };

  const stale = shown === null || shown.status !== filters.status || shown.days !== filters.days || shown.typed !== query;
  return (
    <View style={common.fill}>
      <Header title="Orders" subtitle={data && !stale ? `${data.orders.length} of ${data.total} orders · ${periodName(data.days)}` : session.shop} />
      <View style={styles.filters}>
        <TextInput
          style={styles.search} value={filters.typed} onChangeText={(typed) => setFilters({ ...filters, typed })} placeholder="Search order, name, phone or email"
          placeholderTextColor={colors.muted} autoCorrect={false} autoCapitalize="none" returnKeyType="search" clearButtonMode="while-editing" accessibilityLabel="Search orders"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {ORDER_PERIODS.map((p) => <Chip key={String(p.days)} label={p.label} on={filters.days === p.days} onPress={() => setFilters({ ...filters, days: p.days })} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {ORDER_TABS.map((t) => <Chip key={t.key} label={`${t.label}${data && !stale && data.counts[t.key] !== undefined ? ` (${data.counts[t.key]})` : ""}`} on={filters.status === t.key} onPress={() => setFilters({ ...filters, status: t.key })} />)}
        </ScrollView>
      </View>
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {data === null || stale ? <LoadState load={load === "ready" ? "loading" : load} onRetry={() => void fetchOrders(false)} /> : data.error ? (
        <View style={styles.center}><Text style={styles.stateText}>{data.error}</Text><Text style={styles.hint}>If this mentions access, add the read orders permission to the Whatzify app in Shopify.</Text></View>
      ) : (
        <FlatList
          data={data.orders}
          keyExtractor={(o) => o.id}
          renderItem={({ item }) => <OrderCard order={item} busy={busy === item.id} onSend={confirmSend} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchOrders(true); }} tintColor={colors.accent} />}
          ListEmptyComponent={<Text style={styles.empty}>{query ? "No orders match your search." : "No orders in this period."}</Text>}
          ListFooterComponent={data.capped ? <Text style={styles.hint}>Showing the newest 100 orders in this period. Pick a shorter period to see everything in it.</Text> : undefined}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function OrderCard({ order, busy, onSend }: { order: OrderRow; busy: boolean; onSend: (order: OrderRow, intent: OrderIntent) => void }) {
  const cancelled = order.fulfillment === "cancelled";
  return (
    <View style={common.card}>
      <View style={styles.top}>
        <Text style={styles.name}>{order.name}</Text>
        <Text style={styles.total}>{order.total}</Text>
      </View>
      <Text style={styles.line}>{order.customer} · {order.placed}</Text>
      <Text style={styles.items} numberOfLines={2}>{order.items}</Text>
      <View style={styles.pills}>
        <Pill tone={order.payment === "paid" ? "ok" : "warn"}>{order.payment || "payment unknown"}</Pill>
        <Pill tone={cancelled ? "bad" : /unfulfilled/.test(order.fulfillment) ? "warn" : "ok"}>{order.fulfillment || "no status"}</Pill>
        <Pill tone={autoTone(order.conf)}>{autoLabel("Confirmation", order.conf)}</Pill>
        <Pill tone={autoTone(order.ship)}>{autoLabel("Shipping", order.ship)}</Pill>
        {order.answer ? <Pill tone={order.answer === "CONFIRMED" ? "ok" : order.answer === "REJECTED" ? "bad" : "info"}>{`Customer: ${order.answer.toLowerCase()}`}</Pill> : null}
      </View>
      {cancelled ? null : (
        <View style={styles.buttons}>
          <Pressable disabled={busy} onPress={() => onSend(order, "send_confirmation")} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, styles.flex, busy && common.disabled, pressed && common.pressed]}>
            <Text style={common.buttonText}>{busy ? "Sending…" : order.conf ? "Send confirmation again" : "Send confirmation"}</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={() => onSend(order, "send_shipping")} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, styles.flex, busy && common.disabled, pressed && common.pressed]}>
            <Text style={common.buttonText}>{busy ? "Sending…" : order.ship ? "Send shipping again" : "Send shipping update"}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { padding: space.m, gap: space.s, backgroundColor: colors.card, borderBottomColor: colors.line, borderBottomWidth: 1 },
  search: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: space.m, paddingVertical: 10, fontSize: 15, color: colors.ink },
  chips: { gap: space.s, paddingVertical: 2 },
  chip: { borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextOn: { color: colors.accentInk },
  list: { padding: space.m, gap: space.s },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  total: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  line: { color: colors.muted, fontSize: 13 },
  items: { color: colors.ink, fontSize: 14 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  buttons: { flexDirection: "row", gap: space.s, marginTop: space.s },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.l, gap: space.m },
  stateText: { color: colors.ink, fontSize: 15, textAlign: "center" },
  hint: { color: colors.muted, fontSize: 13, textAlign: "center", padding: space.m },
  empty: { color: colors.muted, fontSize: 15, textAlign: "center", marginTop: space.xl },
});
