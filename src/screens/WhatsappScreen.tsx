import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Api, WhatsappCommand, WhatsappData } from "../api";
import { pairMessage } from "../messages";
import { connectionHeadline, shortWhen, statusLabel } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, Pill, common, type Load } from "./parts";

const POLL_MS = 5000; // the Shopify page checks about as often
type Props = { api: Api; session: Session; onSignedOut: (notice: string) => void };

/** The WhatsApp link: its state, and the few safe things to do about it. Scanning a QR code and logging out stay in Shopify admin. */
export function WhatsappScreen({ api, session, onSignedOut }: Props) {
  const [data, setData] = useState<WhatsappData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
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
    Alert.alert("Stop WhatsApp?", "Customers will not get replies until you press Reconnect.", [
      { text: "Cancel", style: "cancel" },
      { text: "Stop", style: "destructive", onPress: () => void run("stop", "Stopping WhatsApp. Press Reconnect to go live again.") },
    ]);

  const headline = data ? connectionHeadline(data.status, data.linked, data.phone) : null;
  return (
    <View style={common.fill}>
      <Header title="WhatsApp" subtitle={session.shop} right={data ? <Pill tone={headline?.tone ?? "plain"}>{statusLabel(data.status)}</Pill> : undefined} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {data === null ? <LoadState load={load} onRetry={() => void fetchState(false)} /> : (
        <ScrollView contentContainerStyle={styles.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchState(true); }} tintColor={colors.accent} />}>
          {headline ? (
            <View style={common.card} accessible accessibilityLabel={`${headline.title}. ${headline.text}`}>
              <Text style={styles.title}>{headline.title}</Text>
              <Text style={styles.text}>{headline.text}</Text>
              {data.phone ? <Text style={styles.phone}>+{data.phone}</Text> : null}
              {data.error ? <Text style={styles.error}>{data.error}</Text> : null}
              {data.workerDown ? <Text style={styles.error}>The WhatsApp worker is not running. Press Reconnect to start it.</Text> : null}
            </View>
          ) : null}

          <View style={styles.buttons}>
            {data.status !== "CONNECTED" && (data.linked || data.status === "IDLE") ? (
              <Pressable disabled={busy} onPress={() => void run(data.linked ? "restart" : "start", "Reconnecting. This can take a few seconds.")} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, common.buttonPrimary, styles.flex, busy && common.disabled, pressed && common.pressed]}>
                <Text style={[common.buttonText, common.buttonTextPrimary]}>Reconnect</Text>
              </Pressable>
            ) : null}
            {data.status === "CONNECTED" || data.status === "RECONNECTING" ? (
              <Pressable disabled={busy} onPress={() => void run("restart", "Restarting. This can take a few seconds.")} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, styles.flex, busy && common.disabled, pressed && common.pressed]}>
                <Text style={common.buttonText}>Restart</Text>
              </Pressable>
            ) : null}
            {data.status === "CONNECTED" ? (
              <Pressable disabled={busy} onPress={confirmStop} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, styles.flex, busy && common.disabled, pressed && common.pressed]}>
                <Text style={[common.buttonText, styles.danger]}>Stop</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={common.card}>
            <Row label="Connected since" value={shortWhen(data.lastConnectedAt)} />
            <Row label="Last message in" value={shortWhen(data.lastInboundAt)} />
            <Row label="Last message out" value={shortWhen(data.lastOutboundAt)} />
            <Row label="Waiting to send" value={String(data.queued)} />
            <Row label="Failed to send" value={String(data.failed)} />
          </View>

          {data.failed > 0 ? (
            <View style={common.card}>
              <Text style={styles.sub}>{data.failed} message{data.failed > 1 ? "s" : ""} could not be sent</Text>
              {data.lastFailure ? <Text style={styles.text}>Latest reason: {data.lastFailure.error}</Text> : null}
              <Pressable disabled={busy} onPress={() => void run("retryFailed", "Trying those messages again.")} accessibilityRole="button" accessibilityState={{ disabled: busy }} style={({ pressed }) => [common.button, busy && common.disabled, pressed && common.pressed]}>
                <Text style={common.buttonText}>Retry failed messages</Text>
              </Pressable>
            </View>
          ) : null}

          {data.disconnects.length > 0 ? (
            <View style={common.card}>
              <Text style={styles.sub}>Recent disconnects</Text>
              {data.disconnects.slice(0, 5).map((d, i) => (
                <Text key={`${d.at}-${i}`} style={styles.text}>{shortWhen(d.at)}: {d.reason}</Text>
              ))}
            </View>
          ) : null}
          <Text style={styles.note}>To link a new number or log this one out, open Shopify admin on a computer: Whatzify, then WhatsApp connection.</Text>
        </ScrollView>
      )}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.m, gap: space.m },
  title: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  text: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  phone: { color: colors.accent, fontSize: 15, fontWeight: "700" },
  error: { color: colors.danger, fontSize: 13, fontWeight: "600" },
  buttons: { flexDirection: "row", gap: space.s },
  flex: { flex: 1 },
  danger: { color: colors.danger },
  sub: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowValue: { color: colors.ink, fontSize: 14, fontWeight: "600" },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
