import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api, PlaygroundData } from "../api";
import { pairMessage } from "../messages";
import { playgroundNotice } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, common, type Load } from "./parts";

const MAX_TEXT = 500;
type Item = { kind: "msg" | "typing"; key: string; mine: boolean; body: string };
type Props = { api: Api; session: Session; onBack: () => void; onSignedOut: (notice: string) => void };

/** A practice chat with the assistant, as a made-up customer. Nothing here reaches a real customer. */
export function PlaygroundScreen({ api, session, onBack, onSignedOut }: Props) {
  const [profile, setProfile] = useState("new");
  const [data, setData] = useState<PlaygroundData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const working = useRef(false);
  const latest = useRef(0);
  const hasData = useRef(false);
  const shownId = useRef("new"); // the practice customer whose chat is on screen
  const shownCount = useRef(0);

  const fetchChat = useCallback(async (which: string): Promise<PlaygroundData | null> => {
    const mine = ++latest.current;
    const result = await api.playground(session.token, which);
    if (mine !== latest.current) return null;
    if (result.ok) { hasData.current = true; shownId.current = result.profile.id; shownCount.current = result.messages.length; setData(result); setLoad("ready"); return result; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return null; }
    if (!hasData.current) setLoad(result.reason === "network" ? "offline" : "problem");
    else { setNotice(playgroundNotice(result)); if (which !== shownId.current) setProfile(shownId.current); } // stay on the chat that is on screen
    return null;
  }, [api, session.token, onSignedOut]);

  useEffect(() => {
    void fetchChat(profile);
    return () => { latest.current++; };
  }, [fetchChat, profile]);

  const send = async (message: string) => {
    const typed = message.trim();
    if (!typed || working.current) return;
    working.current = true;
    setPending(typed);
    setText("");
    setNotice(null);
    const before = shownCount.current;
    try {
      const result = await api.playgroundAct(session.token, { intent: "send", profile, text: typed });
      if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      if (!result.ok) {
        setNotice(playgroundNotice(result));
      }
      const fresh = await fetchChat(profile); // shows what was really saved, even after a timeout
      if (!result.ok && !(fresh !== null && fresh.messages.length > before)) setText(typed); // it was not saved: keep what was typed
    } finally {
      working.current = false;
      setPending(null);
    }
  };

  const reset = () => Alert.alert("Start this practice chat again?", "Its messages and what the assistant remembers are cleared.", [
    { text: "Cancel", style: "cancel" },
    { text: "Start again", style: "destructive", onPress: async () => {
      if (working.current) return;
      working.current = true;
      try {
        const result = await api.playgroundAct(session.token, { intent: "reset", profile });
        if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
        if (!result.ok) setNotice(playgroundNotice(result));
        await fetchChat(profile);
      } finally { working.current = false; }
    } },
  ]);

  const switchProfile = (id: string) => {
    if (id === profile || working.current) return;
    setNotice(null);
    setProfile(id);
  };

  // newest first, because the list is upside down so that a new message is always at the bottom
  const items: Item[] = data
    ? [...data.messages.map((m): Item => ({ kind: "msg", key: m.id, mine: m.role === "user", body: m.body })), ...(pending !== null ? [{ kind: "msg", key: "pending", mine: true, body: pending } as Item, { kind: "typing", key: "typing", mine: false, body: "" } as Item] : [])].reverse()
    : [];
  const showing = data !== null && data.profile.id === profile;
  const cartCount = data ? data.cart.reduce((n, l) => n + l.qty, 0) : 0;
  return (
    <View style={common.fill}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}><Text style={styles.backText}>‹ More</Text></Pressable>
      <Header title="AI Playground" subtitle="Practice chat. Nothing is sent to real customers." right={
        <Pressable onPress={reset} accessibilityRole="button" accessibilityLabel="Start this practice chat again" style={({ pressed }) => [styles.reset, pressed && common.pressed]}><Text style={styles.resetText}>Start again</Text></Pressable>
      } />
      {data === null ? <LoadState load={load} onRetry={() => { setLoad("loading"); void fetchChat(profile); }} /> : (
        <KeyboardAvoidingView style={common.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {data.profiles.map((p) => (
              <Pressable key={p.id} onPress={() => switchProfile(p.id)} accessibilityRole="button" accessibilityState={{ selected: p.id === profile }} style={[styles.chip, p.id === profile && styles.chipOn]}>
                <Text style={[styles.chipText, p.id === profile && styles.chipTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {notice ? <Notice text={notice} tone="warn" /> : null}
          {!showing ? <ActivityIndicator style={styles.spinner} color={colors.accent} /> : (
            <>
              <Text style={styles.info}>
                Cart: {cartCount} {cartCount === 1 ? "item" : "items"}{data.lastIntent ? ` · Last answer: ${data.lastIntent}${data.lastSource ? ` (${data.lastSource})` : ""}` : ""}
                {data.memory ? `\n${data.memory}` : ""}
              </Text>
              {items.length === 0 ? <Text style={styles.empty}>Say hello as {data.profile.name}, or tap an idea below.</Text> : null}
              <FlatList
                inverted data={items} keyExtractor={(i) => i.key} style={common.fill} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (item.kind === "typing" ? <Text style={styles.typing} accessibilityLiveRegion="polite">The assistant is writing…</Text> : <Bubble mine={item.mine} body={item.body} />)}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ideaRow} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {data.scenarios.map((s) => (
                  <Pressable key={s} onPress={() => setText(s)} accessibilityRole="button" accessibilityLabel={`Use: ${s}`} style={styles.idea}><Text style={styles.ideaText}>{s}</Text></Pressable>
                ))}
              </ScrollView>
              <View style={styles.composer}>
                <TextInput style={styles.input} value={text} onChangeText={setText} placeholder={`Message as ${data.profile.name}`} placeholderTextColor={colors.muted} multiline maxLength={MAX_TEXT} accessibilityLabel="Practice message" />
                <Pressable disabled={pending !== null || text.trim().length === 0} onPress={() => void send(text)} accessibilityRole="button" accessibilityLabel="Send" style={({ pressed }) => [styles.send, (pending !== null || text.trim().length === 0) && common.disabled, pressed && common.pressed]}>
                  <Text style={styles.sendText}>Send</Text>
                </Pressable>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function Bubble({ mine, body }: { mine: boolean; body: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]} accessible accessibilityLabel={`${mine ? "Customer" : "Assistant"}: ${body}`}>
      <Text style={[styles.bubbleText, mine && styles.mineText]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.m, paddingTop: space.s },
  backText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  reset: { borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  resetText: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  chipRow: { flexGrow: 0, borderBottomColor: colors.line, borderBottomWidth: 1, backgroundColor: colors.card },
  chips: { paddingHorizontal: space.m, paddingVertical: space.s, gap: space.s },
  chip: { borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  chipTextOn: { color: colors.accentInk },
  spinner: { marginTop: space.l },
  info: { color: colors.muted, fontSize: 12, paddingHorizontal: space.m, paddingTop: space.s },
  thread: { padding: space.m, gap: space.s },
  empty: { color: colors.muted, fontSize: 14, textAlign: "center", marginTop: space.l },
  bubble: { maxWidth: "85%", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.accent },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 },
  bubbleText: { color: colors.ink, fontSize: 15 },
  mineText: { color: colors.accentInk },
  typing: { color: colors.muted, fontSize: 12, alignSelf: "flex-start" },
  ideaRow: { flexGrow: 0 },
  idea: { borderRadius: 14, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.paper },
  ideaText: { color: colors.muted, fontSize: 12 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.s, padding: space.m, borderTopColor: colors.line, borderTopWidth: 1, backgroundColor: colors.card },
  input: { flex: 1, maxHeight: 120, backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: space.m, paddingVertical: 10, fontSize: 15, color: colors.ink },
  send: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: space.m },
  sendText: { color: colors.accentInk, fontWeight: "700" },
});
