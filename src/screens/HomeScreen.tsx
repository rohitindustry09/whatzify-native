import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { Api, HomeData } from "../api";
import { pairMessage } from "../messages";
import { connectionHeadline } from "../pageFormat";
import type { Session } from "../session";
import { stripWhatsapp } from "../whatsappFormat";
import { Avatar, Badge, Card, CardTitle, Row, Text, color, space, Swap } from "../ui";
import { ConnectionCard } from "./ConnectionCard";
import { UpdateBanner } from "./UpdateBanner";
import { usePulse } from "../usePulse";
import { Header, LoadState, Notice, Stat, type Load } from "./parts";
import { useRemembered } from "../screenCache";
import { HomeSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

type Props = { api: Api; session: Session; onOpenChat: (waId: string, name: string) => void; onOpenWhatsapp: () => void; onSignedOut: (notice: string) => void };

/** The same numbers as the Shopify Home page: the last 24 hours, and the newest conversations. */
export function HomeScreen({ api, session, onOpenChat, onOpenWhatsapp, onSignedOut }: Props) {
  const [data, setData] = useRemembered<HomeData>("home");
  const [load, setLoad] = useState<Load>(data === null ? "loading" : "ready");
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const fetchHome = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.home(session.token);
    if (mine !== latest.current) return;
    setRefreshing(false);
    if (result.ok) { setData(result); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    setLoad((current) => (quiet && current === "ready" ? current : result.reason === "network" ? "offline" : "problem")); // a quiet refresh never replaces numbers already on screen
  }, [api, session.token, onSignedOut]);

  useEffect(() => {
    void fetchHome(false);
    return () => { latest.current++; };
  }, [fetchHome]);

  // Messages arriving or being answered change these numbers, and the chat pulse notices exactly that.
  usePulse(api, session.token, () => void fetchHome(true), (reason) => { if (reason === "unauthorized") onSignedOut(pairMessage({ ok: false, reason })); });

  const headline = data ? connectionHeadline(data.status, data.phone !== null, data.phone) : null;
  return (
    <View style={styles.fill}>
      <Header title="Home" subtitle={session.shop} />
      <UpdateBanner api={api} token={session.token} />
      {data !== null && (load === "offline" || load === "problem") ? <Notice text="Could not refresh. Showing the last data." tone="warn" /> : null}
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => void fetchHome(false)} skeleton={<HomeSkeleton />} />}>
        {data === null ? null : (
        <ScrollView
          contentContainerStyle={[styles.body, dockPad]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchHome(true); }} tintColor={color.icon} />}
        >
          {headline ? (
            <ConnectionCard
              tone={headline.tone}
              title="WhatsApp"
              subtitle={data.status === "CONNECTED" && data.phone ? `+${data.phone}` : headline.text}
              status={headline.title}
              onPress={onOpenWhatsapp}
              accessibilityLabel={`${headline.title}. ${headline.text} Opens the WhatsApp page.`}
            />
          ) : null}

          <Text variant="headingSm" tone="subdued" style={styles.section}>Last 24 hours</Text>
          <View style={styles.tiles}>
            <Stat label="Open chats" value={data.open} note={`${data.unread} unread`} />
            <Stat label="Needs a human" value={data.human} note={data.human ? "Waiting for you" : "All handled"} />
            <Stat label="Messages received" value={data.received} />
            <Stat label="AI replies" value={data.aiReplies} />
            <Stat label="Team replies" value={data.agentReplies} />
            <Stat label="Carts waiting" value={data.carts} note="Customers with items" />
          </View>

          <CardTitle>Recent conversations</CardTitle>
          <Card padded={false}>
            {data.recent.length === 0 ? (
              <Text variant="bodySm" tone="subdued" style={styles.empty}>No conversations yet. Messages appear here as customers write in.</Text>
            ) : data.recent.map((c, index) => (
              <Row
                key={c.waId}
                leading={<Avatar name={c.name} size={40} />}
                title={c.name}
                subtitle={stripWhatsapp(c.preview) || "No messages yet"}
                topRight={c.unread > 0 ? <Badge tone="success">{`${c.unread} new`}</Badge> : c.aiMode !== "ai" ? <Badge tone="attention">{c.aiMode === "human" ? "Needs human" : "AI paused"}</Badge> : undefined}
                divider={index < data.recent.length - 1}
                onPress={() => onOpenChat(c.waId, c.name)}
                accessibilityLabel={`${c.name}${c.unread ? `, ${c.unread} new` : ""}. ${stripWhatsapp(c.preview)}`}
              />
            ))}
          </Card>
        </ScrollView>
        )}
      </Swap>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.s400, gap: space.s300 },
  section: { marginTop: space.s200 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s200 },
  empty: { padding: space.s400 },
});
