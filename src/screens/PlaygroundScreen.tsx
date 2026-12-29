import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { FONT_FAMILY, FilterPills, Icon, IconButton, RichText, Text, color, radius, space, typeScale, TOUCH, type PillItem, dialog, Swap } from "../ui";
import { KeyboardLift } from "../KeyboardLift";
import type { Api, PlaygroundData } from "../api";
import { pairMessage } from "../messages";
import { playgroundNotice } from "../pageFormat";
import type { Session } from "../session";
import { Header, LoadState, Notice, type Load } from "./parts";
import { ChatSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

const MAX_TEXT = 500;
type Item = { kind: "msg" | "typing"; key: string; mine: boolean; body: string };
type Props = { api: Api; session: Session; onBack?: () => void; onSignedOut: (notice: string) => void };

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

  const reset = () => dialog("Start this practice chat again?", "Its messages and what the assistant remembers are cleared.", [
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
  const cannotSend = pending !== null || text.trim().length === 0;
  const profiles: PillItem[] = data ? data.profiles.map((p) => ({ key: p.id, label: p.label })) : [];
  return (
    <View style={[styles.fill, dockPad]}>
      <Header title="AI Playground" subtitle="Practice chat. Nothing is sent to real customers." onBack={onBack} right={
        <IconButton name="reset" label="Start this practice chat again" onPress={reset} />
      } />
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => { setLoad("loading"); void fetchChat(profile); }} skeleton={<ChatSkeleton />} />}>
        {data === null ? null : (
        <KeyboardLift style={styles.fill}>
          <View style={styles.profiles}><FilterPills items={profiles} selected={profile} onSelect={switchProfile} /></View>
          {notice ? <Notice text={notice} tone="warn" /> : null}
          {!showing ? <ActivityIndicator style={styles.spinner} color={color.icon} /> : (
            <>
              <View style={styles.info}>
                <Icon name="cart" size={16} tint={color.iconSecondary} />
                <Text variant="bodySm" tone="subdued" style={styles.infoText}>
                  Cart: {cartCount} {cartCount === 1 ? "item" : "items"}{data.lastIntent ? ` · Last answer: ${data.lastIntent}${data.lastSource ? ` (${data.lastSource})` : ""}` : ""}
                  {data.memory ? `\n${data.memory}` : ""}
                </Text>
              </View>
              {items.length === 0 ? <Text tone="subdued" style={styles.empty}>Say hello as {data.profile.name}, or tap an idea below.</Text> : null}
              <FlatList
                inverted data={items} keyExtractor={(i) => i.key} style={styles.fill} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (item.kind === "typing" ? <Text variant="bodySm" tone="subdued" style={styles.typing} accessibilityLiveRegion="polite">The assistant is writing…</Text> : <Bubble mine={item.mine} body={item.body} />)}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ideaRow} contentContainerStyle={styles.ideas} keyboardShouldPersistTaps="handled">
                {data.scenarios.map((s) => (
                  <Pressable key={s} onPress={() => setText(s)} accessibilityRole="button" accessibilityLabel={`Use: ${s}`} style={({ pressed }) => [styles.idea, pressed && styles.ideaPressed]}>
                    <Text variant="bodySm" tone="subdued">{s}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.composer}>
                <TextInput
                  style={styles.input} value={text} onChangeText={setText} placeholder={`Message as ${data.profile.name}`} placeholderTextColor={color.textSecondary}
                  multiline maxLength={MAX_TEXT} accessibilityLabel="Practice message"
                />
                <Pressable
                  disabled={cannotSend} onPress={() => void send(text)} accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: cannotSend }}
                  style={({ pressed }) => [styles.send, cannotSend && styles.sendOff, pressed && !cannotSend && styles.sendPressed]}
                >
                  <Icon name="send" size={20} tint={cannotSend ? color.textDisabled : color.textBrandOnBgFill} />
                </Pressable>
              </View>
            </>
          )}
        </KeyboardLift>
        )}
      </Swap>
    </View>
  );
}

function Bubble({ mine, body }: { mine: boolean; body: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]} accessible accessibilityLabel={`${mine ? "Customer" : "Assistant"}: ${body}`}>
      <RichText variant="bodyMd">{body}</RichText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  profiles: { paddingHorizontal: space.s400, paddingBottom: space.s100 },
  spinner: { marginTop: space.s600 },
  info: { flexDirection: "row", alignItems: "flex-start", gap: space.s150, paddingHorizontal: space.s400, paddingVertical: space.s100 },
  infoText: { flex: 1 },
  thread: { padding: space.s400, gap: space.s200 },
  empty: { textAlign: "center", marginTop: space.s600 },
  bubble: { maxWidth: "85%", borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200 },
  mine: { alignSelf: "flex-end", backgroundColor: color.bubbleMine, borderBottomRightRadius: radius.r100 },
  theirs: { alignSelf: "flex-start", backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1, borderBottomLeftRadius: radius.r100 },
  typing: { alignSelf: "flex-start" },
  ideaRow: { flexGrow: 0 },
  ideas: { paddingHorizontal: space.s400, paddingVertical: space.s150, gap: space.s200 },
  idea: { borderRadius: radius.rfull, borderColor: color.border, borderWidth: 1, paddingHorizontal: space.s300, paddingVertical: space.s150, backgroundColor: color.bgSurface },
  ideaPressed: { backgroundColor: color.bgSurfaceHover },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.s200, padding: space.s300, borderTopColor: color.border, borderTopWidth: 1, backgroundColor: color.bgSurface },
  input: {
    flex: 1, maxHeight: 120, minHeight: TOUCH, borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200, color: color.text, backgroundColor: color.inputBgSurface,
    fontFamily: FONT_FAMILY.regular, fontSize: typeScale.bodyMd.fontSize, lineHeight: typeScale.bodyMd.lineHeight,
  },
  send: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillBrand },
  sendOff: { backgroundColor: color.bgFillDisabled },
  sendPressed: { backgroundColor: color.bgFillBrandHover },
});
