import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Api, ChatContact, ChatMessage, PhoneAction } from "../api";
import { actionNotice, canSend, menuFor, type MenuItem } from "../chatActions";
import { modeLabel, stampOf } from "../chatFormat";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { usePulse } from "../usePulse";
import { ActionSheet } from "./ActionSheet";
import { Composer, type ComposerMode } from "./Composer";
import { DetailsSheet } from "./DetailsSheet";

type Props = { api: Api; session: Session; waId: string; onBack: () => void; onSignedOut: (notice: string) => void };
type Load = "loading" | "ready" | "offline" | "problem" | "missing";
type Sheet = "none" | "menu" | "details";

const SOURCE_LABEL: Record<string, string> = { ai: "AI", agent: "You", automation: "Automation", campaign: "Campaign" };
const NEAR_BOTTOM_PX = 120;
const MAX_THREAD = 300; // the server sends at most this many messages
const ALERT_AFTER_MENU_MS = 400; // iOS drops an alert shown while the menu is still sliding away
const KEYBOARD_BEHAVIOR = Platform.OS === "ios" ? "padding" : "height";
const BUSY_NOTICE = "One moment, the last action is still running.";

// Actions that create something a repeat would duplicate carry an id, so the server can ignore a retry after a timeout.
const CREATES = new Set<PhoneAction["type"]>(["send", "note", "resend"]);
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const keyOf = (action: PhoneAction) => ("text" in action ? `${action.type}:${action.text}` : "messageId" in action ? `${action.type}:${action.messageId}` : action.type);
/** Changes whenever the unread count or the newest message does, so a message that arrives right after reading is read too. */
const unreadSignature = (unread: number, messages: ChatMessage[]) => `${unread}:${messages[messages.length - 1]?.id ?? ""}`;

export function ChatScreen({ api, session, waId, onBack, onSignedOut }: Props) {
  const [contact, setContact] = useState<ChatContact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [load, setLoad] = useState<Load>("loading");
  const [drafts, setDrafts] = useState({ reply: "", note: "" }); // a note typed in the wrong tab cannot be sent to the customer
  const [composerMode, setComposerMode] = useState<ComposerMode>("reply");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>("none");
  const latest = useRef(0);
  const busyNow = useRef(false); // set at once, so a second tap in the same moment cannot start a second action
  const markedFor = useRef<string | null>(null);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const list = useRef<FlatList<ChatMessage>>(null);
  const atBottom = useRef(true);
  const draft = drafts[composerMode];
  const setDraft = (text: string) => setDrafts((current) => ({ ...current, [composerMode]: text }));

  const fetchChat = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.chat(session.token, waId);
    if (mine !== latest.current) return;
    if (result.ok) { setContact(result.contact); setMessages(result.messages); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (result.reason === "not_found") { setLoad("missing"); return; }
    if (!quiet) setLoad(result.reason === "network" ? "offline" : "problem"); // a quiet refresh that fails leaves the messages as they are
  }, [api, session.token, waId, onSignedOut]);

  useEffect(() => {
    void fetchChat(false);
    return () => { latest.current++; };
  }, [fetchChat]);

  usePulse(api, session.token, () => void fetchChat(true), (reason) => { if (reason === "unauthorized") onSignedOut(pairMessage({ ok: false, reason })); });

  /** Does one action, one at a time. Returns true when the server did it. */
  const run = useCallback(async (action: PhoneAction): Promise<boolean> => {
    if (busyNow.current) { setNotice(BUSY_NOTICE); return false; }
    busyNow.current = true; setBusy(true); setNotice(null);
    let toSend: PhoneAction = action;
    if (CREATES.has(action.type)) {
      const key = keyOf(action);
      if (pending.current?.key !== key) pending.current = { key, id: newId() }; // the same text again is a retry: it keeps its id
      toSend = { ...action, requestId: pending.current.id } as PhoneAction;
    }
    try {
      const result = await api.act(session.token, waId, toSend);
      if (result.ok) { pending.current = null; void fetchChat(true); return true; }
      if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return false; }
      setNotice(actionNotice(result, action.type));
      if (result.reason !== "not_found") void fetchChat(true); // show what the server really has, for example a message saved as not sent
      return false;
    } finally {
      busyNow.current = false; setBusy(false);
    }
  }, [api, session.token, waId, fetchChat, onSignedOut]);

  // Opening a chat reads it: the unread count goes to zero here and in the Shopify app. Once per count and newest message, so a
  // message that arrives right after is read as well, and a failed attempt is tried again at the next refresh.
  useEffect(() => {
    if (!contact || contact.unread <= 0) { markedFor.current = null; return; }
    const signature = unreadSignature(contact.unread, messages);
    if (markedFor.current === signature) return;
    markedFor.current = signature;
    void api.act(session.token, waId, { type: "read" }).then((result) => {
      if (result.ok) void fetchChat(true);
      else if (result.reason === "unauthorized") onSignedOut(pairMessage(result));
      else markedFor.current = null;
    });
  }, [contact, messages, api, session.token, waId, fetchChat, onSignedOut]);

  const send = async () => {
    if (!canSend(draft, contact, busy)) return;
    const text = draft;
    const sent = await run({ type: composerMode === "reply" ? "send" : "note", text });
    if (sent) { atBottom.current = true; setDrafts((current) => (current[composerMode] === text ? { ...current, [composerMode]: "" } : current)); } // not cleared if you already started a new message
  };

  const pick = (item: MenuItem) => {
    setSheet("none");
    // "Mark as unread" is your choice, so reading must not undo it while you are in the chat.
    if (item.action.type === "unread" && contact) markedFor.current = unreadSignature(Math.max(1, contact.unread), messages);
    const go = () => void run(item.action);
    if (!item.confirm) { go(); return; }
    const ask = () => Alert.alert(`${item.label}?`, item.confirm, [{ text: "Cancel", style: "cancel" }, { text: item.label, style: "destructive", onPress: go }]);
    if (Platform.OS === "ios") setTimeout(ask, ALERT_AFTER_MENU_MS); else ask();
  };

  const title = contact?.name ?? "Chat";
  const composerShown = load === "ready" && contact !== null && !contact.blocked;

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={KEYBOARD_BEHAVIOR}>
      <View style={styles.header}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to chats" style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
          {contact ? <Text style={styles.sub}>{modeLabel(contact.aiMode)}{contact.status === "resolved" ? " · Resolved" : ""}{contact.pinned ? " · Pinned" : ""}{contact.archived ? " · Archived" : ""}</Text> : null}
        </View>
        {contact ? (
          <Pressable onPress={() => setSheet("menu")} accessibilityRole="button" accessibilityLabel="Chat actions" style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <Text style={styles.menuText}>⋯</Text>
          </Pressable>
        ) : null}
      </View>

      {contact && (contact.reason || contact.notes || contact.tags.length > 0 || contact.optedOut) ? (
        <View style={styles.info}>
          {contact.reason ? <Text style={styles.infoLine}>Needs you: {contact.reason}</Text> : null}
          {contact.tags.length > 0 ? <Text style={styles.infoLine}>Tags: {contact.tags.join(", ")}</Text> : null}
          {contact.notes ? <Text style={styles.infoLine}>Note: {contact.notes}</Text> : null}
          {contact.optedOut ? <Text style={styles.infoLine}>This customer opted out of messages.</Text> : null}
        </View>
      ) : null}

      {load === "loading" ? <ActivityIndicator style={styles.center} color={colors.accent} /> : null}
      {load === "missing" ? <Text style={[styles.stateText, styles.center]}>This chat no longer exists.</Text> : null}
      {load === "offline" || load === "problem" ? (
        <View style={styles.center}>
          <Text style={styles.stateText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
          <Pressable onPress={() => void fetchChat(false)} accessibilityRole="button" style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : null}

      {load === "ready" ? (
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <Bubble message={item} canResend={!busy && !contact?.blocked} onResend={() => void run({ type: "resend", messageId: item.id })} />}
          contentContainerStyle={styles.thread}
          initialNumToRender={MAX_THREAD} // the whole thread (at most 300 messages) is laid out at once, so "scroll to the newest" lands on the end
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            atBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < NEAR_BOTTOM_PX;
          }}
          scrollEventThrottle={100}
          onContentSizeChange={() => { if (atBottom.current) list.current?.scrollToEnd({ animated: false }); }} // stay at the newest message unless you scrolled up to read
          ListEmptyComponent={<Text style={[styles.stateText, styles.empty]}>No messages yet.</Text>}
        />
      ) : null}

      {/* Where there is no reply box (a blocked customer, or the chat did not load) an action's error is shown here. */}
      {notice && !composerShown && sheet === "none" ? <Text style={styles.banner} accessibilityLiveRegion="polite">{notice}</Text> : null}
      {load === "ready" && contact?.blocked ? (
        <View style={styles.footer}><Text style={styles.footerText}>This customer is blocked. Unblock them from the ⋯ menu to reply.</Text></View>
      ) : null}
      {composerShown && contact ? (
        <Composer
          draft={draft}
          onDraft={(text) => { setDraft(text); if (notice) setNotice(null); }}
          mode={composerMode}
          onMode={(mode) => { setComposerMode(mode); setNotice(null); }}
          onSend={() => void send()}
          sendable={canSend(draft, contact, busy)}
          busy={busy}
          notice={notice}
          aiWillPause={contact.aiMode === "ai"}
        />
      ) : null}

      <ActionSheet visible={sheet === "menu"} items={contact ? menuFor(contact) : []} onClose={() => setSheet("none")} onPick={pick} onDetails={() => setSheet("details")} />
      <DetailsSheet
        visible={sheet === "details"}
        contact={contact}
        busy={busy}
        notice={sheet === "details" ? notice : null}
        onClose={() => { setSheet("none"); setNotice(null); }}
        onTag={(text, on) => run({ type: "tag", text, value: on })}
        onSaveNotes={(text) => run({ type: "notes", text })}
      />
    </KeyboardAvoidingView>
  );
}

function Bubble({ message, canResend, onResend }: { message: ChatMessage; canResend: boolean; onResend: () => void }) {
  const mine = message.role !== "user";
  const note = message.role === "note";
  const failed = message.status === "failed";
  const titles = message.cards.map((c) => (typeof c === "object" && c !== null && typeof (c as { title?: unknown }).title === "string" ? (c as { title: string }).title : "Product"));
  return (
    <View style={[styles.bubbleWrap, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs, note && styles.bubbleNote, failed && styles.bubbleFailed]}>
        {mine ? <Text style={styles.source}>{note ? "Private note" : SOURCE_LABEL[message.source] ?? "AI"}</Text> : null}
        <Text style={styles.body} selectable>{message.body}</Text>
        {titles.map((t, i) => <Text key={`${i}-${t}`} style={styles.card}>📦 {t}</Text>)}
        <Text style={styles.meta}>{stampOf(message.createdAt)}{mine && !failed && !note ? `  ${message.status === "read" ? "✓✓ read" : message.status === "delivered" ? "✓✓" : message.status === "queued" ? "…" : "✓"}` : ""}</Text>
        {failed ? <Text style={styles.failed}>Not sent{message.error ? `: ${message.error}` : ""}</Text> : null}
        {failed && mine && !note ? (
          <Pressable onPress={onResend} disabled={!canResend} accessibilityRole="button" accessibilityLabel="Send this message again" style={({ pressed }) => [styles.resend, !canResend && styles.resendOff, pressed && styles.pressed]}>
            <Text style={styles.resendText}>Send again</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: "row", alignItems: "center", gap: space.s, padding: space.s, backgroundColor: colors.card, borderBottomColor: colors.line, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { color: colors.accent, fontSize: 34, lineHeight: 36 },
  menuText: { color: colors.accent, fontSize: 28, lineHeight: 30, fontWeight: "700" },
  headerText: { flex: 1 },
  title: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  sub: { color: colors.muted, fontSize: 12 },
  info: { backgroundColor: colors.warnSoft, padding: space.m, gap: 2 },
  infoLine: { color: colors.ink, fontSize: 13 },
  banner: { backgroundColor: colors.dangerSoft, color: colors.danger, fontSize: 13, padding: space.s, textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.l, gap: space.m },
  stateText: { color: colors.muted, fontSize: 15, textAlign: "center" },
  empty: { marginTop: space.xl },
  retry: { borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: space.l },
  retryText: { color: colors.ink, fontWeight: "600" },
  thread: { padding: space.m, gap: space.s },
  bubbleWrap: { flexDirection: "row" },
  left: { justifyContent: "flex-start" },
  right: { justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", borderRadius: 14, padding: 10, gap: 3 },
  bubbleTheirs: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 },
  bubbleMine: { backgroundColor: colors.okSoft },
  bubbleNote: { backgroundColor: colors.warnSoft },
  bubbleFailed: { backgroundColor: colors.dangerSoft },
  source: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  body: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  card: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  meta: { color: colors.muted, fontSize: 11, alignSelf: "flex-end" },
  failed: { color: colors.danger, fontSize: 12 },
  resend: { alignSelf: "flex-start", marginTop: 4, borderColor: colors.danger, borderWidth: 1, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 },
  resendOff: { opacity: 0.4 },
  resendText: { color: colors.danger, fontWeight: "700", fontSize: 13 },
  footer: { padding: space.s, backgroundColor: colors.card, borderTopColor: colors.line, borderTopWidth: 1 },
  footerText: { color: colors.muted, fontSize: 12, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
