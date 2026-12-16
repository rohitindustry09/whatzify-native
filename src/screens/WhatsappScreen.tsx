import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { Api, WhatsappCommand, WhatsappData } from "../api";
import { pairMessage } from "../messages";
import { connectionHeadline, shortWhen, statusLabel } from "../pageFormat";
import type { Session } from "../session";
import { Banner, Button, Card, CardTitle, Icon, Text, color, space, dialog, Swap } from "../ui";
import { Header, LoadState, Notice, Pill, type Load } from "./parts";
import { useRemembered } from "../screenCache";
import { WhatsappSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

const POLL_MS = 5000; // the Shopify page checks about as often
const MAX_DISCONNECTS_SHOWN = 5;
type Props = { api: Api; session: Session; onSignedOut: (notice: string) => void };

/** The WhatsApp link: its state, and the few safe things to do about it. Scanning a QR code and logging out stay in Shopify admin. */
export function WhatsappScreen({ api, session, onSignedOut }: Props) {
  const [data, setData] = useRemembered<WhatsappData>("whatsapp");
  const [load, setLoad] = useState<Load>(data === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  const working = useRef(false);

  const fetchState = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.whatsapp(session.token);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) { setData(result); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    setLoad((current) => (quiet && current === "ready" ? current : result.reason === "network" ? "offline" : "problem"));
  }, [api, session.token, onSignedOut]);

  useEffect(() => {
    void fetchState(false);
    const timer = setInterval(() => { if (AppState.currentState === "active") void fetchState(true); }, POLL_MS);
    return () => { clearInterval(timer); latest.current++; };
  }, [fetchState]);

  const run = async (command: WhatsappCommand, done: string) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      const result = await api.whatsappCommand(session.token, command);
      if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      setNotice(result.ok ? { text: done, ok: true } : { text: result.reason === "rate_limited" ? "Too many tries. Wait a minute." : result.reason === "network" ? "Cannot reach the server. Check your internet connection." : "That did not work. Please try again.", ok: false });
      void fetchState(true);
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const confirmStop = () =>
    dialog("Stop WhatsApp?", "Customers will not get replies until you press Reconnect.", [
      { text: "Cancel", style: "cancel" },
      { text: "Stop", style: "destructive", onPress: () => void run("stop", "Stopping WhatsApp. Press Reconnect to go live again.") },
    ]);

  const headline = data ? connectionHeadline(data.status, data.linked, data.phone) : null;
  const canReconnect = data !== null && data.status !== "CONNECTED" && (data.linked || data.status === "IDLE");
  const canRestart = data !== null && (data.status === "CONNECTED" || data.status === "RECONNECTING");
  return (
    <View style={styles.fill}>
      <Header title="WhatsApp" subtitle={session.shop} right={data ? <Pill tone={headline?.tone ?? "plain"}>{statusLabel(data.status)}</Pill> : undefined} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {data !== null && (load === "offline" || load === "problem") ? <Notice text="Could not refresh. This may not be the latest status." tone="warn" /> : null}
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => void fetchState(false)} skeleton={<WhatsappSkeleton />} />}>
        {data === null ? null : (
        <ScrollView contentContainerStyle={[styles.body, dockPad]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchState(true); }} tintColor={color.icon} />}>
          {headline ? (
            <Card>
              <View accessible accessibilityLabel={`${headline.title}. ${headline.text}`} style={styles.hero}>
                <View style={styles.heroTitle}>
                  <Icon name="phone" size={20} tint={color.icon} />
                  <CardTitle>{headline.title}</CardTitle>
                </View>
                <Text variant="bodyMd" tone="subdued">{headline.text}</Text>
                {data.phone ? <Text variant="bodyMd" weight="semibold">+{data.phone}</Text> : null}
              </View>
              {data.error ? <Banner tone="critical">{data.error}</Banner> : null}
              {data.workerDown ? <Banner tone="warning">The WhatsApp worker is not running. Press Reconnect to start it.</Banner> : null}
            </Card>
          ) : null}

          {canReconnect || canRestart ? (
            <View style={styles.buttons}>
              {canReconnect ? <View style={styles.flex}><Button variant="primary" fullWidth disabled={busy} onPress={() => void run(data.linked ? "restart" : "start", "Reconnecting. This can take a few seconds.")}>Reconnect</Button></View> : null}
              {canRestart ? <View style={styles.flex}><Button fullWidth disabled={busy} onPress={() => void run("restart", "Restarting. This can take a few seconds.")}>Restart</Button></View> : null}
              {data.status === "CONNECTED" ? <View style={styles.flex}><Button tone="critical" fullWidth disabled={busy} onPress={confirmStop}>Stop</Button></View> : null}
            </View>
          ) : null}

          <Card padded={false}>
            <Fact label="Connected since" value={shortWhen(data.lastConnectedAt)} />
            <Fact label="Last message in" value={shortWhen(data.lastInboundAt)} />
            <Fact label="Last message out" value={shortWhen(data.lastOutboundAt)} />
            <Fact label="Waiting to send" value={String(data.queued)} />
            <Fact label="Failed to send" value={String(data.failed)} last />
          </Card>

          {data.failed > 0 ? (
            <Banner tone="critical" title={`${data.failed} message${data.failed > 1 ? "s" : ""} could not be sent`} action={busy ? undefined : { label: "Retry failed messages", onPress: () => void run("retryFailed", "Trying those messages again.") }}>
              {data.lastFailure ? `Latest reason: ${data.lastFailure.error}` : undefined}
            </Banner>
          ) : null}

          {data.disconnects.length > 0 ? (
            <Card>
              <CardTitle>Recent disconnects</CardTitle>
              {data.disconnects.slice(0, MAX_DISCONNECTS_SHOWN).map((d, i) => (
                <Text key={`${d.at}-${i}`} variant="bodySm" tone="subdued">{shortWhen(d.at)}: {d.reason}</Text>
              ))}
            </Card>
          ) : null}
          <Text variant="bodySm" tone="subdued" style={styles.note}>To link a new number or log this one out, open Shopify admin on a computer: Whatzify, then WhatsApp connection.</Text>
        </ScrollView>
        )}
      </Swap>
    </View>
  );
}

function Fact({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.fact, !last && styles.factRule]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="bodyMd" tone="subdued">{label}</Text>
      <Text variant="bodyMd" weight="semibold">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.s400, gap: space.s300 },
  hero: { gap: space.s100 },
  heroTitle: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  buttons: { flexDirection: "row", gap: space.s200 },
  flex: { flex: 1 },
  fact: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space.s400, paddingVertical: space.s300 },
  factRule: { borderBottomColor: color.border, borderBottomWidth: 1 },
  note: { paddingHorizontal: space.s100 },
});
