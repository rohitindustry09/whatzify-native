import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import type { Api, ReviewBatch, ReviewLeftOut, ReviewRowData, ReviewUpcoming, ReviewsData } from "../api";
import { fulfillmentTone } from "../customerFormat";
import { pairMessage } from "../messages";
import { askFilters, askLabel, askTone, filterAsked, periodName, reviewLine, saveNotice, shortWhen, tallyLine } from "../pageFormat";
import type { Session } from "../session";
import { Banner, Button, Card, FilterPills, Tabs, Text, color, space, type PillItem, type TabItem, dialog, Swap } from "../ui";
import { Header, LoadState, Notice, Pill, Stat, type Load } from "./parts";
import { pageKey, recall, remember, keepLast, LAST_DATA, SHOPIFY_SLOW } from "../screenCache";
import { CardsSkeleton, StatsAndCardsSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

type Tab = "delivered" | "leftOut" | "coming" | "sent";
const TABS: readonly TabItem[] = [{ key: "delivered", label: "Delivered" }, { key: "leftOut", label: "Left out" }, { key: "coming", label: "Coming up" }, { key: "sent", label: "Sent" }];
const PERIODS: (number | null)[] = [7, 30, 90, null];
const PERIOD_PILLS: readonly PillItem[] = PERIODS.map((p) => ({ key: String(p), label: p === null ? "All" : `${p} days` }));
type Item = { t: "row"; key: string; v: ReviewRowData } | { t: "left"; key: string; v: ReviewLeftOut } | { t: "up"; key: string; v: ReviewUpcoming } | { t: "batch"; key: string; v: ReviewBatch };
type Props = { api: Api; session: Session; onBack?: () => void; onSignedOut: (notice: string) => void };

/** Delivered orders and whether each was asked for a review, what is coming up, and what was sent. Sending requests stays in Shopify admin. */
export function ReviewsScreen({ api, session, onBack, onSignedOut }: Props) {
  const [days, setDays] = useState<number | null>(30);
  const [tab, setTab] = useState<Tab>("delivered");
  const [askKey, setAskKey] = useState("all"); // which review-message status is chosen on the Delivered tab
  const [data, setData] = useState<ReviewsData | null>(() => recall<ReviewsData>(pageKey("reviews", 30)));
  const [load, setLoad] = useState<Load>(data === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  const hasData = useRef(data !== null);
  const working = useRef(false);

  const fetchData = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const key = pageKey("reviews", days);
    const last = recall<ReviewsData>(key);
    if (last !== null) { hasData.current = true; setData(last); } // seen before: shown at once, and refreshed in the background
    const result = await api.reviews(session.token, days);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) {
      const { value, old } = keepLast(result, last);
      hasData.current = true;
      remember(key, value); setData(value); setLoad("ready");
      if (old || value.asOf) setNotice({ text: old ? LAST_DATA : SHOPIFY_SLOW, ok: false });
      return;
    }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (last !== null) setNotice({ text: LAST_DATA, ok: false });
    if (!quiet || !hasData.current) setLoad(result.reason === "network" ? "offline" : "problem");
  }, [api, session.token, days, onSignedOut]);

  useEffect(() => {
    void fetchData(false);
    return () => { latest.current++; };
  }, [fetchData]);

  const stop = () => dialog("Cancel the waiting messages?", "Messages not sent yet are cancelled. Those people can be asked again later.", [
    { text: "Keep them", style: "cancel" },
    { text: "Cancel them", style: "destructive", onPress: async () => {
      if (working.current) return;
      working.current = true;
      setBusy(true);
      try {
        const result = await api.reviewsStop(session.token);
        if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
        setNotice({ text: saveNotice(result), ok: result.ok });
        if (result.ok) void fetchData(true);
      } finally {
        working.current = false;
        setBusy(false);
      }
    } },
  ]);

  const current = data !== null && data.days === days ? data : null; // rows for another period are never shown under this one
  const statusPills = current === null ? [] : askFilters(current.rows);
  const chosenAsk = statusPills.some((p) => p.key === askKey) ? askKey : "all"; // a status nobody has any more falls back to All
  const items: Item[] = current === null ? [] : tab === "delivered" ? filterAsked(current.rows, chosenAsk).map((v) => ({ t: "row", key: v.id, v }))
    : tab === "leftOut" ? current.leftOut.map((v) => ({ t: "left", key: v.id, v }))
    : tab === "coming" ? current.upcoming.map((v) => ({ t: "up", key: v.order, v })) : current.batches.map((v) => ({ t: "batch", key: v.batchId, v }));

  const asked = current ? current.rows.filter((r) => r.ask !== null && r.ask.state !== "none").length : 0;
  const header = current === null ? null : (
    <View style={styles.headerBody}>
      <View style={styles.stats}>
        <Stat label="Delivered" value={`${current.rows.length}${current.capped ? "+" : ""}`} note={periodName(current.days)} />
        <Stat label="Asked" value={asked} />
        <Stat label="Waiting" value={current.queue.waiting} />
      </View>
      <Banner tone={current.cfg.autoEnabled ? "success" : "info"}>
        {current.cfg.autoEnabled ? `Automatic requests are on: ${current.cfg.delayDays} days after delivery, between ${current.cfg.sendFromHour}:00 and ${current.cfg.sendToHour}:00.` : "Automatic requests are off."}
      </Banner>
      {current.error ? <Banner tone="warning">{current.error}</Banner> : null}
      {!current.connected ? <Banner tone="warning">WhatsApp is not connected, so review requests cannot go out.</Banner> : null}
      {!current.cfg.hasReviewLink ? <Banner tone="info">No Google review link is set. Add it in Shopify admin under Reviews to send review requests.</Banner> : null}
      {current.queue.waiting > 0 ? (
        <Card>
          <Text variant="bodyMd" weight="semibold">{current.queue.waiting} {current.queue.waiting === 1 ? "message is" : "messages are"} waiting to go out</Text>
          {current.queue.next ? <Text variant="bodySm" tone="subdued">Next one: {shortWhen(current.queue.next)}</Text> : null}
          <Button disabled={busy} onPress={stop}>Cancel waiting messages</Button>
        </Card>
      ) : null}
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {tab === "delivered" ? <FilterPills items={PERIOD_PILLS} selected={String(days)} onSelect={(key) => setDays(key === "null" ? null : Number(key))} /> : null}
      {tab === "delivered" ? <FilterPills items={statusPills} selected={chosenAsk} onSelect={setAskKey} /> : null}
      {tab === "leftOut" ? <Text variant="bodySm" tone="subdued">Shopify says these were delivered, but the note on the order says otherwise, so nobody is asked for a review.</Text> : null}
    </View>
  );

  const empty = tab === "delivered" ? "No delivered orders in this period." : tab === "leftOut" ? "Nothing was left out in this period." : tab === "coming" ? (current?.cfg.autoEnabled ? "Nothing is scheduled right now." : "Automatic requests are off, so nothing is scheduled.") : "No review requests have been sent yet.";
  return (
    <View style={styles.fill}>
      <Header title="Reviews" subtitle={data?.storeName ?? session.shop} onBack={onBack} />
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => void fetchData(false)} skeleton={<StatsAndCardsSkeleton />} />}>
        {data === null ? null : (
        <>
          <Tabs items={TABS} selected={tab} onSelect={(key) => setTab(key as Tab)} />
          <FlatList
            data={items} keyExtractor={(i) => i.key} contentContainerStyle={[styles.list, dockPad]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchData(true); }} tintColor={color.icon} />}
            ListHeaderComponent={current === null ? <LoadState load={load === "ready" ? "loading" : load} onRetry={() => void fetchData(false)} skeleton={<CardsSkeleton cards={2} lines={2} padded={false} />} /> : header ?? undefined}
            ListEmptyComponent={current === null ? undefined : <Text tone="subdued" style={styles.empty}>{empty}</Text>}
            renderItem={({ item }) => (item.t === "row" ? <RowCard row={item.v} /> : item.t === "left" ? <LeftOutCard left={item.v} /> : item.t === "up" ? <UpcomingCard up={item.v} /> : <BatchCard batch={item.v} />)}
          />
        </>
        )}
      </Swap>
    </View>
  );
}

function RowCard({ row }: { row: ReviewRowData }) {
  const state = row.ask?.state ?? "none";
  return (
    <Card>
      <View style={styles.line}>
        <Text variant="bodyMd" weight="semibold" style={styles.flex}>{row.order} · {row.customer}</Text>
        <Pill tone={askTone(state)}>{askLabel(state)}</Pill>
      </View>
      <Text variant="bodySm" tone="subdued">{row.product}{row.more > 0 ? ` + ${row.more} more` : ""}</Text>
      <Text variant="bodySm" tone="subdued">Delivered {shortWhen(row.deliveredAt)}{row.estimated ? " (estimated)" : ""}{row.phone ? ` · ${row.phone}` : ""}</Text>
      <Text variant="bodySm" weight="medium">{reviewLine(row.ask)}</Text>
      {row.blocked ? <View style={styles.start}><Pill tone="warn">{row.blocked}</Pill></View> : null}
      {row.ask?.detail ? <Text variant="bodySm" tone="subdued">{row.ask.detail}</Text> : null}
    </Card>
  );
}

function LeftOutCard({ left }: { left: ReviewLeftOut }) {
  return (
    <Card>
      <View style={styles.line}>
        <Text variant="bodyMd" weight="semibold" style={styles.flex}>{left.order} · {left.customer}</Text>
        <Pill tone={fulfillmentTone(left.status, false)}>{left.status}</Pill>
      </View>
      {left.product ? <Text variant="bodySm" tone="subdued">{left.product}</Text> : null}
      <Text variant="bodySm">{left.reason}</Text>
    </Card>
  );
}

function UpcomingCard({ up }: { up: ReviewUpcoming }) {
  return (
    <Card>
      <Text variant="bodyMd" weight="semibold">{up.order} · {up.customer}</Text>
      <Text variant="bodySm" tone="subdued">{up.product}</Text>
      <Text variant="bodySm" tone="subdued">Will be asked {shortWhen(up.due)}</Text>
    </Card>
  );
}

function BatchCard({ batch }: { batch: ReviewBatch }) {
  return (
    <Card>
      <Text variant="bodyMd" weight="semibold">{batch.source === "auto" ? "Automatic" : "Manual"} · {shortWhen(batch.at)}</Text>
      <Text variant="bodySm" tone="subdued">{tallyLine(batch.tally)}</Text>
      {batch.people.map((p) => (
        <Text key={`${batch.batchId}-${p.order}`} variant="bodySm">{p.customer || "Customer"} · {p.order} · {askLabel(p.state)}</Text>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  list: { padding: space.s400, gap: space.s300 },
  headerBody: { gap: space.s300, paddingBottom: space.s100 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space.s200 },
  line: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  flex: { flex: 1 },
  start: { alignSelf: "flex-start" },
  empty: { textAlign: "center", marginTop: space.s600 },
});
