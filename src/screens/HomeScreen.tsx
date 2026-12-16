import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Api, HomeData } from "../api";
import { pairMessage } from "../messages";
import { connectionHeadline } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { usePulse } from "../usePulse";
import { Header, LoadState, Pill, Stat, type Load } from "./parts";

type Props = { api: Api; session: Session; onOpenChat: (waId: string) => void; onOpenWhatsapp: () => void; onSignedOut: (notice: string) => void };

/** The same numbers as the Shopify Home page: the last 24 hours, and the newest conversations. */
export function HomeScreen({ api, session, onOpenChat, onOpenWhatsapp, onSignedOut }: Props) {
  const [data, setData] = useState<HomeData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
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
      {data === null ? <LoadState load={load} onRetry={() => void fetchHome(false)} /> : (
        <ScrollView
          contentContainerStyle={styles.body}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchHome(true); }} tintColor={colors.accent} />}
        >
          {headline ? (
            <Pressable onPress={onOpenWhatsapp} accessibilityRole="button" accessibilityLabel={`${headline.title}. ${headline.text} Opens the WhatsApp page.`} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
              <Pill tone={headline.tone}>{headline.title}</Pill>
              <Text style={styles.heroText}>{data.status === "CONNECTED" && data.phone ? `WhatsApp +${data.phone}` : headline.text}</Text>
            </Pressable>
          ) : null}
          <Text style={styles.section}>Last 24 hours</Text>
          <View style={styles.tiles}>
            <Stat label="Open chats" value={data.open} note={`${data.unread} unread`} />
            <Stat label="Needs a human" value={data.human} note={data.human ? "Waiting for you" : "All handled"} />
            <Stat label="Messages received" value={data.received} />
            <Stat label="AI replies" value={data.aiReplies} />
            <Stat label="Team replies" value={data.agentReplies} />
            <Stat label="Carts waiting" value={data.carts} note="Customers with items" />
          </View>
          <Text style={styles.section}>Recent conversations</Text>
          {data.recent.length === 0 ? <Text style={styles.empty}>No conversations yet. Messages appear here as customers write in.</Text> : data.recent.map((c) => (
            <Pressable key={c.waId} onPress={() => onOpenChat(c.waId)} accessibilityRole="button" accessibilityLabel={`${c.name}${c.unread ? `, ${c.unread} new` : ""}. ${c.preview}`} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{(c.name.replace(/^\+/, "")[0] ?? "?").toUpperCase()}</Text></View>
              <View style={styles.rowBody}>
                <Text style={styles.name} numberOfLines={1}>{c.name}</Text>
                <Text style={styles.preview} numberOfLines={1}>{c.preview || "No messages yet"}</Text>
              </View>
              {c.unread > 0 ? <Pill tone="ok">{`${c.unread} new`}</Pill> : c.aiMode !== "ai" ? <Pill tone="warn">{c.aiMode === "human" ? "needs human" : "AI paused"}</Pill> : null}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.m, gap: space.s },
  hero: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: space.m, gap: space.s },
  heroText: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  section: { color: colors.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginTop: space.s },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  empty: { color: colors.muted, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: space.m },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.okSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  rowBody: { flex: 1, gap: 2 },
  name: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  preview: { color: colors.muted, fontSize: 13 },
  pressed: { opacity: 0.7 },
});
