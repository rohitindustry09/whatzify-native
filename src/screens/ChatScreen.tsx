import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, FlatList, Platform, Pressable, StyleSheet, View } from "react-native";
import { Avatar, Banner, Button, Icon, IconButton, RichText, Text, color, radius, space, dialog, Swap, SlideOver } from "../ui";
import { CustomerScreen } from "./CustomerScreen";
import { KeyboardLift } from "../KeyboardLift";
import type { ActResult, Api, ChatContact, ChatMessage, PhoneAction } from "../api";
import { actionNotice, canSend, menuFor, type MenuItem } from "../chatActions";
import { modeLabel, stampOf } from "../chatFormat";
import { captionOf } from "../mediaFormat";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { ChatSkeleton } from "../ui/skeletons";
import { usePulse } from "../usePulse";
import { ActionSheet } from "./ActionSheet";
import { Composer, type ComposerMode } from "./Composer";
import { DetailsSheet } from "./DetailsSheet";
import { MediaBubble } from "./MediaBubble";
import { TranslateButton, TranslatedBox } from "./TranslateParts";
import { canTranslate } from "../translate";
import { chatNeedsTranslation, type TranslationState } from "../translationState";
import { useTranslations } from "../useTranslations";
import { newestFirst, type ChatCall, type ChatItem } from "../calls";
import { CallBubble } from "./CallBubble";
import { useSuggest } from "../useSuggest";
import { useCopiedPicture } from "../useCopiedPicture";
import { UNREADABLE, base64Of, markOf, pictureProblem } from "../copiedPicture";
import { useOutgoingPictures } from "../useOutgoingPictures";
import { NeedsYou } from "./NeedsYou";
import { PictureSheet } from "./PictureSheet";
import { canSuggest } from "../suggest";
import { pageKey, recall, remember } from "../screenCache";

type Props = { api: Api; session: Session; waId: string; knownName?: string; /** none beside the list on a computer: there is nothing to go back to */ onBack?: () => void; onSignedOut: (notice: string) => void };
type Load = "loading" | "ready" | "offline" | "problem" | "missing";
type OpenChat = { contact: ChatContact; messages: ChatMessage[]; calls: ChatCall[]; stale?: boolean };
const LAST_CHAT = "Could not refresh. New messages may be missing.";
type Sheet = "none" | "menu" | "details";

const SOURCE_LABEL: Record<string, string> = { ai: "AI", agent: "You", automation: "Automation", campaign: "Campaign" };
const ALERT_AFTER_MENU_MS = 400; // iOS drops an alert shown while the menu is still sliding away
const AVATAR = 44;
const HEADER_MIN = 72;
const BUSY_NOTICE = "One moment, the last action is still running.";

// Actions that create something a repeat would duplicate carry an id, so the server can ignore a retry after a timeout.
const CREATES = new Set<PhoneAction["type"]>(["send", "note", "resend"]);
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const keyOf = (action: PhoneAction) => ("text" in action ? `${action.type}:${action.text}` : "messageId" in action ? `${action.type}:${action.messageId}` : action.type);
/** Changes whenever the unread count or the newest message does, so a message that arrives right after reading is read too. */
const unreadSignature = (unread: number, messages: ChatMessage[]) => `${unread}:${messages[messages.length - 1]?.id ?? ""}`;

export function ChatScreen({ api, session, waId, knownName, onBack, onSignedOut }: Props) {
  const lastSeen = useRef(recall<OpenChat>(pageKey("chat", waId))); // what this chat showed last time: there at once, while it refreshes
  const [contact, setContact] = useState<ChatContact | null>(lastSeen.current?.contact ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>(lastSeen.current?.messages ?? []);
  const [calls, setCalls] = useState<ChatCall[]>(lastSeen.current?.calls ?? []);
  const [load, setLoad] = useState<Load>(lastSeen.current ? "ready" : "loading");
  const [drafts, setDrafts] = useState({ reply: "", note: "" }); // a note typed in the wrong tab cannot be sent to the customer
  const [composerMode, setComposerMode] = useState<ComposerMode>("reply");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>("none");
  const [profileOpen, setProfileOpen] = useState(false); // the customer's page slides over the chat, so the chat and its draft stay as they are

  useEffect(() => { // the Android back button closes the customer's page first
    if (!profileOpen) return undefined;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { setProfileOpen(false); return true; });
    return () => subscription.remove();
  }, [profileOpen]);
  const latest = useRef(0);
  const busyNow = useRef(false); // set at once, so a second tap in the same moment cannot start a second action
  const markedFor = useRef<string | null>(null);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const list = useRef<FlatList<ChatItem<ChatMessage>>>(null);
  const said = useMemo(() => messages.map((m) => ({ id: m.id, text: wordsOf(m) })), [messages]);
  const translations = useTranslations(api, session.token, said, onSignedOut, setNotice); // English versions of messages: kept only while this chat is open
  const foreign = useMemo(() => chatNeedsTranslation(said), [said]);
  const copiedPicture = useCopiedPicture(load === "ready" && contact !== null && !contact.blocked);
  const suggestion = useSuggest(api, session.token, waId, onSignedOut); // the sparkle: an AI-drafted reply, kept only until you use or close it
  const thread = useMemo(() => newestFirst(messages, calls), [messages, calls]); // newest first: the list is upside down, so the chat opens on the newest message
  const draft = drafts[composerMode];
  const draftsNow = useRef(drafts); // for work that ends later, such as getting photos ready
  draftsNow.current = drafts;
  const setDraft = (text: string) => setDrafts((current) => ({ ...current, [composerMode]: text }));

  const fetchChat = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet && !lastSeen.current) setLoad("loading");
    const result = await api.chat(session.token, waId);
    if (mine !== latest.current) return;
    if (result.ok) {
      const { contact: who, messages: said, calls: rang } = result;
      if (lastSeen.current?.stale) setNotice(null);
      lastSeen.current = { contact: who, messages: said, calls: rang };
      remember<OpenChat>(pageKey("chat", waId), lastSeen.current);
      setContact(who); setMessages(said); setCalls(rang); setLoad("ready");
      return;
    }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (result.reason === "not_found") { setLoad("missing"); return; }
    if (lastSeen.current) { if (!quiet) { lastSeen.current = { ...lastSeen.current, stale: true }; setNotice(LAST_CHAT); } return; } // the messages stay as they are
    if (!quiet) setLoad(result.reason === "network" ? "offline" : "problem");
  }, [api, session.token, waId, onSignedOut]);

  useEffect(() => {
    void fetchChat(false);
    return () => { latest.current++; };
  }, [fetchChat]);

  usePulse(api, session.token, () => void fetchChat(true), (reason) => { if (reason === "unauthorized") onSignedOut(pairMessage({ ok: false, reason })); });

  /** Does one action, one at a time. Returns true when the server did it. */
  const attempt = useCallback(async (kind: PhoneAction["type"], call: () => Promise<ActResult>): Promise<boolean> => {
    if (busyNow.current) { setNotice(BUSY_NOTICE); return false; }
    busyNow.current = true; setBusy(true); setNotice(null);
    try {
      const result = await call();
      if (result.ok) { pending.current = null; void fetchChat(true); return true; }
      if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return false; }
      setNotice(actionNotice(result, kind));
      if (result.reason !== "not_found") void fetchChat(true); // show what the server really has, for example a message saved as not sent
      return false;
    } finally {
      busyNow.current = false; setBusy(false);
    }
  }, [fetchChat, onSignedOut]);

  /** The same thing again is a retry: it keeps its id, so the server never does it twice. */
  const idFor = (key: string): string => {
    if (pending.current?.key !== key) pending.current = { key, id: newId() };
    return pending.current.id;
  };
  const run = (action: PhoneAction) => attempt(action.type, () =>
    api.act(session.token, waId, CREATES.has(action.type) ? ({ ...action, requestId: idFor(keyOf(action)) } as PhoneAction) : action));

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
    if (sent) { list.current?.scrollToOffset({ offset: 0, animated: false }); setDrafts((current) => (current[composerMode] === text ? { ...current, [composerMode]: "" } : current)); } // not cleared if you already started a new message
  };

  // Pictures you copied or chose from the gallery: opened for a look first, then sent one after another.
  const pictures = useOutgoingPictures({
    sendOne: (photo, caption) => {
      const image = base64Of(photo);
      if (!image) { setNotice(UNREADABLE); return Promise.resolve(false); }
      return attempt("send", () => api.sendPicture(session.token, waId, { image, caption, requestId: idFor(`picture:${markOf(photo)}:${caption}`) }));
    },
    onCaptionSent: () => setDrafts((current) => ({ ...current, reply: "" })), // what was typed went along as the caption
    onClosed: (first, from) => { if (from === "copied") copiedPicture.settle(first); },
    onAllSent: () => list.current?.scrollToOffset({ offset: 0, animated: false }),
    notice: setNotice,
  });
  const openCopied = async () => {
    const uri = await copiedPicture.open();
    const problem = uri ? pictureProblem(uri) : UNREADABLE;
    if (problem || !uri) { setNotice(problem ?? UNREADABLE); return; }
    setNotice(null); pictures.open([uri], "copied", draftsNow.current.reply);
  };

  const pick = (item: MenuItem) => {
    setSheet("none");
    // "Mark as unread" is your choice, so reading must not undo it while you are in the chat.
    if (item.action.type === "unread" && contact) markedFor.current = unreadSignature(Math.max(1, contact.unread), messages);
    const go = () => void run(item.action);
    if (!item.confirm) { go(); return; }
    const ask = () => dialog(`${item.label}?`, item.confirm, [{ text: "Cancel", style: "cancel" }, { text: item.label, style: "destructive", onPress: go }]);
    if (Platform.OS === "ios") setTimeout(ask, ALERT_AFTER_MENU_MS); else ask();
  };

  const title = contact?.name ?? knownName ?? "Chat"; // the name from the tapped row shows at once; the rest follows when the chat arrives
  const composerShown = load === "ready" && contact !== null && !contact.blocked;
  const showInfo = contact !== null && (contact.optedOut || contact.notes !== "" || contact.tags.length > 0);

  return (
    <KeyboardLift style={styles.fill}>
      <View style={styles.header}>
        {onBack ? <IconButton name="arrowLeft" label="Back to chats" onPress={onBack} filled /> : null}
        <Pressable
          onPress={() => setProfileOpen(true)} disabled={!contact && !knownName} accessibilityRole="button" accessibilityLabel={`Open ${title}'s profile, orders and cart`}
          style={({ pressed }) => [styles.who, pressed && styles.whoPressed]}
        >
          {contact || knownName ? <Avatar name={title} size={AVATAR} /> : <View style={styles.avatarGap} />}
          <View style={styles.headerText}>
            <Text variant="bodyLg" weight="semibold" numberOfLines={1} accessibilityRole="header">{title}</Text>
            {contact ? <Text variant="bodySm" tone="subdued" numberOfLines={1}>{modeLabel(contact.aiMode)}{contact.status === "resolved" ? " · Resolved" : ""}{contact.pinned ? " · Pinned" : ""}{contact.archived ? " · Archived" : ""}</Text> : null}
          </View>
        </Pressable>
        {foreign ? (
          <IconButton
            name="languageTranslate" label={translations.whole ? "Hide the English translations" : "Translate the whole chat to English"}
            onPress={translations.toggleWhole} filled on={translations.whole} busy={translations.busy}
          />
        ) : null}
        {contact ? <IconButton name="menuHorizontal" label="Chat actions" onPress={() => setSheet("menu")} filled /> : null}
      </View>

      {contact ? <NeedsYou waId={waId} reason={contact.reason} /> : null}
      {contact && showInfo ? (
        <View style={styles.info}>
          {contact.optedOut ? <Banner tone="info">This customer opted out of messages.</Banner> : null}
          {contact.tags.length > 0 || contact.notes ? (
            <View style={styles.infoLines}>
              {contact.tags.length > 0 ? <Text variant="bodySm" tone="subdued">Tags: {contact.tags.join(", ")}</Text> : null}
              {contact.notes ? <Text variant="bodySm" tone="subdued">Note: {contact.notes}</Text> : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <Swap ready={load !== "loading"} fallback={<ChatSkeleton />}>
      {load === "loading" ? null : (<>
      {load === "missing" ? <Text tone="subdued" style={[styles.stateText, styles.center]}>This chat no longer exists.</Text> : null}
      {load === "offline" || load === "problem" ? (
        <View style={styles.center}>
          <Text tone="subdued" style={styles.stateText}>{load === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
          <Button onPress={() => void fetchChat(false)}>Try again</Button>
        </View>
      ) : null}

      {load === "ready" && thread.length === 0 ? <Text tone="subdued" style={[styles.stateText, styles.empty]}>No messages yet.</Text> : null}
      {load === "ready" && thread.length > 0 ? (
        <FlatList
          ref={list}
          inverted // offset 0 is the newest message, so opening a chat lands on it, and a new message appears at the bottom
          data={thread}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => ("call" in item ? <CallBubble call={item.call} /> : (
            <Bubble
              message={item.message} canResend={!busy && !contact?.blocked} onResend={() => void run({ type: "resend", messageId: item.message.id })} mediaUrl={api.mediaUrl}
              translation={translations.states[item.message.id]} onTranslate={translations.toggle}
            />
          ))}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
        />
      ) : null}
      </>)}
      </Swap>

      {/* Where there is no reply box (a blocked customer, or the chat did not load) an action's error is shown here. */}
      {notice && !composerShown && sheet === "none" ? <View style={styles.banner}><Banner tone="critical">{notice}</Banner></View> : null}
      {load === "ready" && contact?.blocked ? (
        <View style={styles.footer}><Text variant="bodySm" tone="subdued" style={styles.stateText}>This customer is blocked. Unblock them from the ⋯ menu to reply.</Text></View>
      ) : null}
      {(composerShown && contact) || load === "loading" ? (
        <Composer
          draft={draft}
          onDraft={(text) => { setDraft(text); if (notice) setNotice(null); }}
          mode={composerMode}
          onMode={(mode) => { setComposerMode(mode); setNotice(null); }}
          onSend={() => void send()}
          sendable={contact !== null && canSend(draft, contact, busy)}
          busy={busy}
          notice={pictures.outgoing ? null : notice}
          copied={copiedPicture.copied ? { uri: copiedPicture.copied.uri, onOpen: () => void openCopied() } : null}
          photos={{ onChoose: () => void pictures.choose(() => draftsNow.current.reply), loading: pictures.choosing, disabled: contact === null }}
          aiWillPause={contact?.aiMode === "ai"}
          suggest={{
            available: canSuggest(composerMode, contact, busy), loading: suggestion.loading, result: suggestion.result, error: suggestion.error,
            onAsk: suggestion.ask, onClose: suggestion.close,
            onUse: (text) => { setDrafts((current) => ({ ...current, reply: text })); suggestion.close(); setNotice(null); }, // fills the box; you still press Send
          }}
        />
      ) : null}

      <ActionSheet
        visible={sheet === "menu"} items={contact ? menuFor(contact) : []} onClose={() => setSheet("none")} onPick={pick} onDetails={() => setSheet("details")}
        mode={composerShown ? composerMode : undefined} onMode={(mode) => { setComposerMode(mode); setNotice(null); setSheet("none"); }}
      />
      <PictureSheet
        outgoing={pictures.outgoing} busy={busy || pictures.sending} problem={pictures.outgoing ? notice : null}
        onCaption={pictures.setCaption} onRemove={pictures.remove} onClose={pictures.close} onSend={() => void pictures.send()}
      />
      <SlideOver visible={profileOpen}>
        <CustomerScreen api={api} session={session} waId={waId} knownName={title} onBack={() => setProfileOpen(false)} onSignedOut={onSignedOut} />
      </SlideOver>
      <DetailsSheet
        visible={sheet === "details"}
        contact={contact}
        busy={busy}
        notice={sheet === "details" ? notice : null}
        onClose={() => { setSheet("none"); setNotice(null); }}
        onTag={(text, on) => run({ type: "tag", text, value: on })}
        onSaveNotes={(text) => run({ type: "notes", text })}
      />
    </KeyboardLift>
  );
}

/** What a message says. With a real file shown, the "[Customer sent an image]" placeholder is dropped and only the caption stays. */
const wordsOf = (message: ChatMessage): string => (message.media ? captionOf(message.body) : message.body);

type BubbleProps = {
  message: ChatMessage; canResend: boolean; onResend: () => void; mediaUrl: (path: string) => string;
  translation?: TranslationState; onTranslate: (id: string, text: string) => void;
};

function Bubble({ message, canResend, onResend, mediaUrl, translation, onTranslate }: BubbleProps) {
  const mine = message.role !== "user";
  const media = message.media;
  const text = wordsOf(message);
  const note = message.role === "note";
  const failed = message.status === "failed";
  const titles = message.cards.map((c) => (typeof c === "object" && c !== null && typeof (c as { title?: unknown }).title === "string" ? (c as { title: string }).title : "Product"));
  const back = failed ? color.bubbleFailed : note ? color.bubbleNote : mine ? color.bubbleMine : color.bgSurface;
  const translate = canTranslate(text) ? <View style={styles.translateSlot}><TranslateButton state={translation} onPress={() => onTranslate(message.id, text)} /></View> : null;
  return (
    <View style={[styles.bubbleWrap, mine ? styles.right : styles.left]}>
      {mine ? translate : null}
      <View style={[styles.bubble, { backgroundColor: back }, mine ? styles.cornerMine : styles.cornerTheirs, !mine && styles.bubbleTheirs]}>
        {mine ? <Text variant="bodyXs" weight="semibold" tone="subdued">{note ? "Private note" : SOURCE_LABEL[message.source] ?? "AI"}</Text> : null}
        {media ? <MediaBubble media={media} url={mediaUrl(media.url)} /> : null}
        {text ? <RichText variant="bodyMd" selectable>{text}</RichText> : null}
        {translate ? <TranslatedBox state={translation} /> : null}
        {titles.map((t, i) => (
          <View key={`${i}-${t}`} style={styles.productCard}>
            <Icon name="package" size={16} tint={color.icon} />
            <Text variant="bodySm" weight="semibold" numberOfLines={2} style={styles.productText}>{t}</Text>
          </View>
        ))}
        <Text variant="bodyXs" tone="subdued" style={styles.meta}>{stampOf(message.createdAt)}{mine && !failed && !note ? `  ${message.status === "read" ? "✓✓ read" : message.status === "delivered" ? "✓✓" : message.status === "queued" ? "…" : "✓"}` : ""}</Text>
        {failed ? <Text variant="bodySm" tone="critical">Not sent{message.error ? `: ${message.error}` : ""}</Text> : null}
        {failed && mine && !note ? (
          <Button variant="plain" tone="critical" onPress={onResend} disabled={!canResend} accessibilityLabel="Send this message again">Send again</Button>
        ) : null}
      </View>
      {mine ? null : translate}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  header: { flexDirection: "row", alignItems: "center", gap: space.s200, paddingHorizontal: space.s300, paddingVertical: space.s300, minHeight: HEADER_MIN, backgroundColor: color.bgSurface, borderBottomColor: color.border, borderBottomWidth: 1 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s300, borderRadius: radius.r300, paddingVertical: space.s100 },
  whoPressed: { backgroundColor: color.bgFillTransparentSecondary },
  headerText: { flex: 1 },
  avatarGap: { width: AVATAR, height: AVATAR },
  info: { padding: space.s300, gap: space.s200 },
  infoLines: { gap: space.s025 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s400 },
  stateText: { textAlign: "center" },
  empty: { marginTop: space.s800 },
  thread: { padding: space.s300, gap: space.s200 },
  bubbleWrap: { flexDirection: "row", alignItems: "center", gap: space.s150 },
  translateSlot: { alignSelf: "center" },
  left: { justifyContent: "flex-start" },
  right: { justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200, gap: space.s050 },
  bubbleTheirs: { borderColor: color.borderSecondary, borderWidth: 1 },
  cornerMine: { borderBottomRightRadius: radius.r100 },
  cornerTheirs: { borderBottomLeftRadius: radius.r100 },
  productCard: { flexDirection: "row", alignItems: "center", gap: space.s150, marginTop: space.s050, padding: space.s200, borderRadius: radius.r200, backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1 },
  productText: { flexShrink: 1 },
  meta: { alignSelf: "flex-end" },
  banner: { margin: space.s300 },
  footer: { padding: space.s300, backgroundColor: color.bgSurface, borderTopColor: color.border, borderTopWidth: 1 },
});
