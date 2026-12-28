import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { Button, Card, FilterPills, SearchField, Tabs, Text, color, radius, space, type PillItem, type TabItem, dialog, Swap } from "../ui";
import type { Api, OrderIntent, OrderRow, OrdersData } from "../api";
import { fulfillmentTone } from "../customerFormat";
import { pairMessage } from "../messages";
import { ORDER_PERIODS, ORDER_TABS, autoLabel, autoTone, orderSendNotice, periodName, whyLines } from "../pageFormat";
import type { Session } from "../session";
import { Header, LoadState, Notice, Pill, type Load } from "./parts";
import { pageKey, recall, remember, keepLast, LAST_DATA, SHOPIFY_SLOW } from "../screenCache";
import { OrdersSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

const SEARCH_DEBOUNCE_MS = 400;
type Props = { api: Api; session: Session; onSignedOut: (notice: string) => void };
type Filters = { status: string; days: number | null; typed: string };

/** The Shopify Orders page: recent orders, what was messaged about each, and buttons to send those messages again. */
export function OrdersScreen({ api, session, onSignedOut }: Props) {
  const [filters, setFilters] = useState<Filters>({ status: "all", days: 7, typed: "" });
  const [query, setQuery] = useState("");
  const [data, setData] = useState<OrdersData | null>(() => recall<OrdersData>(pageKey("orders", "all", 7, "")));
  const [shown, setShown] = useState<Filters | null>(() => (data === null ? null : { status: "all", days: 7, typed: "" })); // the filters the rows on screen belong to
  const [load, setLoad] = useState<Load>(data === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [outdated, setOutdated] = useState<string | null>(null); // why the rows on screen are not the newest
  const [busy, setBusy] = useState<string | null>(null);
  const latest = useRef(0);
  const sending = useRef(false);
  const hasData = useRef(data !== null);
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
    const key = pageKey("orders", asked.status, asked.days, asked.typed);
    const last = recall<OrdersData>(key);
    if (last !== null) { hasData.current = true; setData(last); setShown(asked); } // seen before: shown at once, and refreshed in the background
    const result = await api.orders(session.token, { q: query, days: filters.days, status: filters.status });
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) {
      const { value, old } = keepLast(result, last);
      hasData.current = true;
      remember(key, value); setData(value); setShown(asked); setOutdated(old ? LAST_DATA : value.asOf ? SHOPIFY_SLOW : null); setLoad("ready");
      return;
    }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (last !== null) setOutdated(LAST_DATA);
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
    dialog(`Send the ${what}?`, `${order.customer} will get a WhatsApp message about ${order.name}.`, [
      { text: "Cancel", style: "cancel", onPress: () => { confirming.current = false; } },
      { text: "Send", onPress: () => { confirming.current = false; void send(order, intent); } },
    ], { onDismiss: () => { confirming.current = false; } });
  };

  const stale = shown === null || shown.status !== filters.status || shown.days !== filters.days || shown.typed !== query;
  const periods: PillItem[] = ORDER_PERIODS.map((p) => ({ key: String(p.days), label: p.label }));
  const tabs: TabItem[] = ORDER_TABS.map((t) => ({ key: t.key, label: t.label, count: data && !stale ? data.counts[t.key] : undefined }));
  const pickPeriod = (key: string) => setFilters({ ...filters, days: key === "null" ? null : Number(key) });
  return (
    <View style={styles.fill}>
      <Header title="Orders" subtitle={data && !stale ? `${data.orders.length} of ${data.total} orders · ${periodName(data.days)}` : session.shop} />
      <View style={styles.search}>
        <SearchField
          value={filters.typed} onChangeText={(typed) => setFilters({ ...filters, typed })} placeholder="Search order, name, phone or email" autoCorrect={false} autoCapitalize="none"
          returnKeyType="search" accessibilityLabel="Search orders"
        />
        <FilterPills items={periods} selected={String(filters.days)} onSelect={pickPeriod} />
      </View>
      <Tabs items={tabs} selected={filters.status} onSelect={(status) => setFilters({ ...filters, status })} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : outdated && !stale ? <Notice text={outdated} tone="warn" /> : null}
      <Swap ready={!(data === null || stale)} fallback={<LoadState load={load === "ready" ? "loading" : load} onRetry={() => void fetchOrders(false)} skeleton={<OrdersSkeleton />} />}>
        {data === null || stale ? null : data.error ? (
        <View style={styles.center}>
          <Text style={styles.stateText}>{data.error}</Text>
          <Text variant="bodySm" tone="subdued" style={styles.stateText}>If this mentions access, add the read orders permission to the Whatzify app in Shopify.</Text>
        </View>
      ) : (
        <FlatList
          data={data.orders}
          keyExtractor={(o) => o.id}
          renderItem={({ item }) => <OrderCard order={item} busy={busy === item.id} onSend={confirmSend} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchOrders(true); }} tintColor={color.icon} />}
          ListEmptyComponent={<Text tone="subdued" style={styles.empty}>{query ? "No orders match your search." : "No orders in this period."}</Text>}
          ListFooterComponent={data.capped ? <Text variant="bodySm" tone="subdued" style={styles.footer}>Showing the newest 100 orders in this period. Pick a shorter period to see everything in it.</Text> : undefined}
          contentContainerStyle={[styles.list, dockPad]}
        />
        )}
      </Swap>
    </View>
  );
}

function OrderCard({ order, busy, onSend }: { order: OrderRow; busy: boolean; onSend: (order: OrderRow, intent: OrderIntent) => void }) {
  const cancelled = order.fulfillment === "cancelled";
  const reasons = whyLines(order.why);
  return (
    <Card>
      <View style={styles.top}>
        <Text variant="headingMd">{order.name}</Text>
        <Text variant="bodyMd" weight="semibold">{order.total}</Text>
      </View>
      <Text variant="bodySm" tone="subdued">{order.customer} · {order.placed}</Text>
      <Text variant="bodyMd" numberOfLines={2}>{order.items}</Text>
      {order.note ? <Text variant="bodySm" tone="subdued" numberOfLines={3}>{`Note: ${order.note}`}</Text> : null}
      <View style={styles.pills}>
        <Pill tone={order.payment === "paid" ? "ok" : "warn"}>{order.payment || "payment unknown"}</Pill>
        <Pill tone={fulfillmentTone(order.fulfillment, cancelled)}>{order.fulfillment || "no status"}</Pill>
        {reasons.length === 0 ? <Pill tone={autoTone(order.conf)}>{autoLabel("Confirmation", order.conf)}</Pill> : null}
        {reasons.length === 0 ? <Pill tone={autoTone(order.ship)}>{autoLabel("Shipping", order.ship)}</Pill> : null}
        {order.answer ? <Pill tone={order.answer === "CONFIRMED" ? "ok" : order.answer === "REJECTED" ? "bad" : "info"}>{`Customer: ${order.answer.toLowerCase()}`}</Pill> : null}
      </View>
      {reasons.length > 0 ? (
        <View style={styles.why}>
          {reasons.map((r) => (
            <View key={r.label} style={styles.whyRow}>
              <Text variant="bodySm" tone="subdued" style={styles.whyLabel}>{r.label}</Text>
              <Text variant="bodySm" style={styles.whyText}>{r.text}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {cancelled ? null : (
        <View style={styles.buttons}>
          <Button fullWidth disabled={busy} onPress={() => onSend(order, "send_confirmation")}>{busy ? "Sending…" : order.conf ? "Send confirmation again" : "Send confirmation"}</Button>
          <Button fullWidth disabled={busy} onPress={() => onSend(order, "send_shipping")}>{busy ? "Sending…" : order.ship ? "Send shipping again" : "Send shipping update"}</Button>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  search: { paddingHorizontal: space.s400, paddingBottom: space.s200, gap: space.s200 },
  list: { padding: space.s400, gap: space.s300 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space.s150, marginTop: space.s100 },
  why: { gap: space.s100, marginTop: space.s200, padding: space.s300, borderRadius: radius.r200, backgroundColor: color.bg },
  whyRow: { flexDirection: "row", gap: space.s200 },
  whyLabel: { width: 88 },
  whyText: { flex: 1 },
  buttons: { gap: space.s200, marginTop: space.s200 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s300 },
  stateText: { textAlign: "center" },
  footer: { textAlign: "center", padding: space.s300 },
  empty: { textAlign: "center", marginTop: space.s800 },
});
