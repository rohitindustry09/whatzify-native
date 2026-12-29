import { ActivityIndicator, Image, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button, FONT_FAMILY, Icon, Text, color, radius, space, typeScale, TOUCH } from "../ui";
import { MAX_REPLY_CHARS } from "../chatActions";
import { desktop } from "../desktop";
import { SuggestTray, type Suggestion } from "./SuggestTray";

export type ComposerMode = "reply" | "note";

type Props = {
  draft: string;
  onDraft: (text: string) => void;
  mode: ComposerMode;
  onMode: (mode: ComposerMode) => void;
  onSend: () => void;
  sendable: boolean;
  busy: boolean;
  notice: string | null;
  aiWillPause: boolean; // replying takes over from the AI, so say so before it happens
  /** The picture copied last on this phone: a small thumbnail beside Send that opens it for a look before sending. */
  copied?: { uri: string | null; onOpen: () => void } | null;
  /** The gallery button inside the box: opens the phone's photo picker. `loading` while the chosen photos are being made ready. */
  photos?: { onChoose: () => void; loading: boolean; disabled: boolean };
  /** The sparkle: the AI drafts a reply for you to read first. Hidden when there is nothing to answer or this is a private note. */
  suggest?: { available: boolean; loading: boolean; result: Suggestion | null; error: string | null; onAsk: () => void; onUse: (text: string) => void; onClose: () => void };
};

const LIMIT_WARNING_SHARE = 0.9;

type KeyPress = { nativeEvent: { key: string }; preventDefault: () => void };
/** On a computer Enter sends and Shift+Enter starts a new line. Enter that only picks a word (Hindi and other typing helpers) does neither. */
const enterSends = (event: KeyPress): boolean => {
  const keys = event.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
  return keys.key === "Enter" && keys.shiftKey !== true && keys.isComposing !== true;
};

/** The box at the bottom of a chat: write a reply to the customer. A private note (only you and your team see it) is chosen from the chat's ⋯ menu, and the box says so while it is on. */
export function Composer({ draft, onDraft, mode, onMode, onSend, sendable, busy, notice, aiWillPause, copied, photos, suggest }: Props) {
  const reply = mode === "reply";
  const sparkle = reply && suggest?.available === true;
  const over = draft.length > MAX_REPLY_CHARS;
  return (
    <View style={styles.bar}>
      {!reply ? (
        <View style={styles.noteStrip}>
          <Icon name="note" size={16} tint={color.textWarning} />
          <Text variant="bodySm" weight="medium" style={styles.noteText}>Private note: only you and your team see it</Text>
          <Button variant="plain" onPress={() => onMode("reply")}>Back to reply</Button>
        </View>
      ) : null}
      <View style={styles.body}>
        {reply && aiWillPause ? <Text variant="bodyXs" tone="subdued">Sending a reply pauses the AI for this chat.</Text> : null}
        {notice ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{notice}</Text> : null}
        {sparkle && suggest?.error ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{suggest.error}</Text> : null}
        {sparkle && suggest?.loading ? <Text variant="bodySm" tone="subdued" accessibilityLiveRegion="polite">Thinking of a reply…</Text> : null}
        {sparkle && suggest?.result ? <SuggestTray suggestion={suggest.result} onUse={suggest.onUse} onClose={suggest.onClose} /> : null}
        <View style={styles.row}>
          {sparkle && suggest ? (
            <Pressable
              onPress={suggest.onAsk}
              disabled={suggest.loading}
              accessibilityRole="button"
              accessibilityLabel="Suggest a reply with AI"
              accessibilityState={{ disabled: suggest.loading, busy: suggest.loading }}
              style={({ pressed }) => [styles.sparkle, pressed && styles.sparklePressed]}
            >
              {suggest.loading ? <ActivityIndicator color={color.icon} /> : <Icon name="magic" size={20} tint={color.icon} />}
            </Pressable>
          ) : null}
          <View style={styles.field}>
            <TextInput
              value={draft}
              onChangeText={onDraft}
              multiline
              onKeyPress={desktop ? (event) => { if (!enterSends(event)) return; event.preventDefault(); if (sendable) onSend(); } : undefined}
              placeholder={reply ? "Write a reply" : "Write a private note"}
              placeholderTextColor={color.textSecondary}
              accessibilityLabel={reply ? "Reply to the customer" : "Private note"}
              style={[styles.input, !reply && styles.inputNote, reply && photos && styles.inputWithPhotos]}
            />
            {reply && photos ? (
              <Pressable
                onPress={photos.onChoose} disabled={photos.disabled || photos.loading || busy} accessibilityRole="button" accessibilityLabel="Choose photos to send"
                accessibilityState={{ disabled: photos.disabled || photos.loading || busy, busy: photos.loading }} style={({ pressed }) => [styles.photos, pressed && styles.photosPressed]}
              >
                {photos.loading ? <ActivityIndicator color={color.icon} /> : <Icon name="image" size={22} tint={photos.disabled ? color.iconDisabled : color.icon} />}
              </Pressable>
            ) : null}
          </View>
          {reply && copied ? (
            <Pressable
              onPress={copied.onOpen} disabled={busy} accessibilityRole="button" accessibilityLabel="Send the picture you copied"
              style={({ pressed }) => [styles.copied, pressed && styles.copiedPressed]}
            >
              {copied.uri ? <Image source={{ uri: copied.uri }} style={styles.copiedImage} resizeMode="cover" /> : <Icon name="clipboard" size={20} tint={color.icon} />}
            </Pressable>
          ) : null}
          <Pressable
            onPress={onSend}
            disabled={!sendable}
            accessibilityRole="button"
            accessibilityLabel={reply ? "Send reply" : "Save note"}
            accessibilityState={{ disabled: !sendable, busy }}
            style={({ pressed }) => [styles.send, !sendable && styles.sendOff, pressed && sendable && styles.sendPressed]}
          >
            {busy ? <ActivityIndicator color={color.textDisabled} /> : <Icon name={reply ? "send" : "note"} size={20} tint={sendable ? color.textBrandOnBgFill : color.textDisabled} />}
          </Pressable>
        </View>
        {draft.length > MAX_REPLY_CHARS * LIMIT_WARNING_SHARE ? (
          <Text variant="bodyXs" tone={over ? "critical" : "subdued"} weight={over ? "semibold" : "regular"} style={styles.count}>{draft.length}/{MAX_REPLY_CHARS}{over ? " - too long" : ""}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: color.bgSurface, borderTopColor: color.border, borderTopWidth: 1 },
  body: { padding: space.s300, gap: space.s150 },
  noteStrip: { flexDirection: "row", alignItems: "center", gap: space.s200, paddingLeft: space.s400, paddingRight: space.s200, minHeight: TOUCH, backgroundColor: color.bubbleNote },
  noteText: { flex: 1 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: space.s200 },
  field: { flex: 1, minWidth: 0 },
  input: {
    maxHeight: 120, minHeight: TOUCH, borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200,
    color: color.text, backgroundColor: color.inputBgSurface, fontFamily: FONT_FAMILY.regular, fontSize: typeScale.bodyMd.fontSize, lineHeight: typeScale.bodyMd.lineHeight,
  },
  inputNote: { backgroundColor: color.bubbleNote },
  inputWithPhotos: { paddingRight: TOUCH }, // the words never run under the button
  photos: { position: "absolute", right: 0, bottom: 0, width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  photosPressed: { opacity: 0.6 },
  send: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillBrand },
  copied: { width: TOUCH, height: TOUCH, borderRadius: radius.r300, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: color.inputBgSurface, borderColor: color.border, borderWidth: 1 },
  copiedPressed: { opacity: 0.7 },
  copiedImage: { width: "100%", height: "100%" },
  sparkle: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.inputBgSurface, borderColor: color.border, borderWidth: 1 },
  sparklePressed: { backgroundColor: color.bgSurfaceHover },
  sendOff: { backgroundColor: color.bgFillDisabled },
  sendPressed: { backgroundColor: color.bgFillBrandHover },
  count: { alignSelf: "flex-end" },
});
