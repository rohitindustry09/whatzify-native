import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import type { Api, ReviewBatch, ReviewRowData, ReviewUpcoming, ReviewsData } from "../api";
import { pairMessage } from "../messages";
import { askLabel, askTone, periodName, saveNotice, shortWhen, tallyLine } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, Pill, Stat, common, type Load } from "./parts";

type Tab = "delivered" | "coming" | "sent";
const TABS: { key: Tab; label: string }[] = [{ key: "delivered", label: "Delivered" }, { key: "coming", label: "Coming up" }, { key: "sent", label: "Sent" }];
const PERIODS: (number | null)[] = [7, 30, 90, null];
type Item = { t: "row"; key: string; v: ReviewRowData } | { t: "up"; key: string; v: ReviewUpcoming } | { t: "batch"; key: string; v: ReviewBatch };
type Props = { api: Api; session: Session; onBack: () => void; onSignedOut: (notice: string) => void };

/** Delivered orders and whether each was asked for a review, what is coming up, and what was sent. Sending requests stays in Shopify admin. */
export function ReviewsScreen({ api, session, onBack, onSignedOut }: Props) {
  const [days, setDays] = useState<number | null>(30);
  const [tab, setTab] = useState<Tab>("delivered");
  const [data, setData] = useState<ReviewsData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  const hasData = useRef(false);
  const working = useRef(false);

  const fetchData = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.reviews(session.token, days);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) { hasData.current = true; setData(result); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (!quiet || !hasData.current) setLoad(result.reason === "network" ? "offline" : "problem");
    else setNotice({ text: "Could not refresh. Showing the last data.", ok: false });
  }, [api, session.token, days, onSignedOut]);

  useEffect(() => {
    void fetchData(false);
    return () => { latest.current++; };
  }, [fetchData]);

  const stop = () => Alert.alert("Cancel the waiting messages?", "Messages not sent yet are cancelled. Those people can be asked again later.", [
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
  const items: Item[] = current === null ? [] : tab === "delivered" ? current.rows.map((v) => ({ t: "row", key: v.id, v }))
    : tab === "coming" ? current.upcoming.map((v) => ({ t: "up", key: v.order, v })) : current.batches.map((v) => ({ t: "batch", key: v.batchId, v }));

  const asked = current ? current.rows.filter((r) => r.ask !== null && r.ask.state !== "none").length : 0;
  const header = current === null ? null : (
    <View style={styles.headerBody}>
      <View style={styles.stats}>
        <Stat label="Delivered" value={`${current.rows.length}${current.capped ? "+" : ""}`} note={periodName(current.days)} />
        <Stat label="Asked" value={asked} />
        <Stat label="Waiting" value={current.queue.waiting} />
      </View>
      <Pill tone={current.cfg.autoEnabled ? "ok" : "plain"}>
        {current.cfg.autoEnabled ? `Automatic: on · ${current.cfg.delayDays} days after delivery · ${current.cfg.sendFromHour}:00 to ${current.cfg.sendToHour}:00` : "Automatic requests are off"}
      </Pill>
      {current.error ? <Notice text={current.error} tone="warn" /> : null}
      {!current.connected ? <Notice text="WhatsApp is not connected, so review requests cannot go out." tone="warn" /> : null}
      {!current.cfg.hasReviewLink ? <Text style={styles.hint}>No Google review link is set. Add it in Shopify admin under Reviews to send review requests.</Text> : null}
      {current.queue.waiting > 0 ? (
        <View style={common.card}>
          <Text style={styles.strong}>{current.queue.waiting} {current.queue.waiting === 1 ? "message is" : "messages are"} waiting to go out</Text>
          {current.queue.next ? <Text style={styles.hint}>Next one: {shortWhen(current.queue.next)}</Text> : null}
          <Pressable disabled={busy} onPress={stop} accessibilityRole="button" style={({ pressed }) => [common.button, busy && common.disabled, pressed && common.pressed]}><Text style={common.buttonText}>Cancel waiting messages</Text></Pressable>
        </View>
      ) : null}
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }} style={[styles.tab, tab === t.key && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === "delivered" ? (
        <View style={styles.periods}>
          {PERIODS.map((p) => (
            <Pressable key={String(p)} onPress={() => setDays(p)} accessibilityRole="button" accessibilityState={{ selected: p === days }} style={[styles.chip, p === days && styles.chipOn]}>
              <Text style={[styles.chipText, p === days && styles.chipTextOn]}>{p === null ? "All" : `${p} days`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  const empty = tab === "delivered" ? "No delivered orders in this period." : tab === "coming" ? (current?.cfg.autoEnabled ? "Nothing is scheduled right now." : "Automatic requests are off, so nothing is scheduled.") : "No review requests have been sent yet.";
  return (
    <View style={common.fill}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}><Text style={styles.backText}>‹ More</Text></Pressable>
      <Header title="Reviews" subtitle={data?.storeName ?? session.shop} />
      {data === null ? <LoadState load={load} onRetry={() => void fetchData(false)} /> : (
        <FlatList
          data={items} keyExtractor={(i) => i.key} contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchData(true); }} />}
          ListHeaderComponent={current === null ? <LoadState load={load === "ready" ? "loading" : load} onRetry={() => void fetchData(false)} /> : header ?? undefined}
          ListEmptyComponent={current === null ? undefined : <Text style={styles.empty}>{empty}</Text>}
          renderItem={({ item }) => (item.t === "row" ? <RowCard row={item.v} /> : item.t === "up" ? <UpcomingCard up={item.v} /> : <BatchCard batch={item.v} />)}
        />
      )}
    </View>
  );
}

function RowCard({ row }: { row: ReviewRowData }) {
  const state = row.ask?.state ?? "none";
  return (
    <View style={[common.card, styles.gap]}>
      <View style={styles.line}>
        <Text style={[styles.strong, styles.flex]}>{row.order} · {row.customer}</Text>
        <Pill tone={askTone(state)}>{askLabel(state)}</Pill>
      </View>
      <Text style={styles.hint}>{row.product}{row.more > 0 ? ` + ${row.more} more` : ""}</Text>
      <Text style={styles.hint}>Delivered {shortWhen(row.deliveredAt)}{row.estimated ? " (estimated)" : ""}{row.phone ? ` · ${row.phone}` : ""}</Text>
      {row.blocked ? <Pill tone="warn">{row.blocked}</Pill> : null}
      {row.ask?.detail ? <Text style={styles.hint}>{row.ask.detail}</Text> : null}
    </View>
  );
}

function UpcomingCard({ up }: { up: ReviewUpcoming }) {
  return (
    <View style={[common.card, styles.gap]}>
      <Text style={styles.strong}>{up.order} · {up.customer}</Text>
      <Text style={styles.hint}>{up.product}</Text>
      <Text style={styles.hint}>Will be asked {shortWhen(up.due)}</Text>
    </View>
  );
}

function BatchCard({ batch }: { batch: ReviewBatch }) {
  return (
    <View style={[common.card, styles.gap]}>
      <Text style={styles.strong}>{batch.source === "auto" ? "Automatic" : "Manual"} · {shortWhen(batch.at)}</Text>
      <Text style={styles.hint}>{tallyLine(batch.tally)}</Text>
      {batch.people.map((p) => (
        <Text key={`${batch.batchId}-${p.order}`} style={styles.person}>{p.customer || "Customer"} · {p.order} · {askLabel(p.state)}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.m, paddingTop: space.s },
  backText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  list: { padding: space.m, gap: space.s },
  headerBody: { gap: space.s, paddingBottom: space.s },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  strong: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  hint: { color: colors.muted, fontSize: 12 },
  person: { color: colors.ink, fontSize: 13 },
  line: { flexDirection: "row", alignItems: "center", gap: space.s },
  flex: { flex: 1 },
  gap: { gap: 4 },
  tabs: { flexDirection: "row", gap: 6 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 },
  tabOn: { backgroundColor: colors.okSoft },
  tabText: { color: colors.muted, fontSize: 13, fontWeight: "700" },
  tabTextOn: { color: colors.accent },
  periods: { flexDirection: "row", gap: space.s, flexWrap: "wrap" },
  chip: { borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextOn: { color: colors.accentInk },
  empty: { color: colors.muted, fontSize: 14, textAlign: "center", marginTop: space.l },
});
