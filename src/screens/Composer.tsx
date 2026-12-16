import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MAX_REPLY_CHARS } from "../chatActions";
import { colors, space } from "../theme";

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
};

const LIMIT_WARNING_SHARE = 0.9;

/** The box at the bottom of a chat: write a reply to the customer, or a private note only you can see. */
export function Composer({ draft, onDraft, mode, onMode, onSend, sendable, busy, notice, aiWillPause }: Props) {
  const reply = mode === "reply";
  const over = draft.length > MAX_REPLY_CHARS;
  return (
    <View style={styles.bar}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(["reply", "note"] as const).map((m) => (
          <Pressable key={m} onPress={() => onMode(m)} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} style={[styles.tab, mode === m && styles.tabOn]}>
            <Text style={[styles.tabText, mode === m && styles.tabTextOn]}>{m === "reply" ? "Reply" : "Private note"}</Text>
          </Pressable>
        ))}
      </View>
      {reply && aiWillPause ? <Text style={styles.hint}>Sending a reply pauses the AI for this chat.</Text> : null}
      {!reply ? <Text style={styles.hint}>Only you and your team see notes. The customer never does.</Text> : null}
      {notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text> : null}
      <View style={styles.row}>
        <TextInput
          value={draft}
          onChangeText={onDraft}
          multiline
          placeholder={reply ? "Write a reply" : "Write a private note"}
          placeholderTextColor={colors.muted}
          accessibilityLabel={reply ? "Reply to the customer" : "Private note"}
          style={styles.input}
        />
        <Pressable
          onPress={onSend}
          disabled={!sendable}
          accessibilityRole="button"
          accessibilityLabel={reply ? "Send reply" : "Save note"}
          accessibilityState={{ disabled: !sendable, busy }}
          style={({ pressed }) => [styles.send, !sendable && styles.sendOff, pressed && styles.pressed]}
        >
          <Text style={styles.sendText}>{busy ? "…" : reply ? "Send" : "Save"}</Text>
        </Pressable>
      </View>
      {draft.length > MAX_REPLY_CHARS * LIMIT_WARNING_SHARE ? <Text style={[styles.count, over && styles.over]}>{draft.length}/{MAX_REPLY_CHARS}{over ? " - too long" : ""}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { padding: space.s, gap: 6, backgroundColor: colors.card, borderTopColor: colors.line, borderTopWidth: 1 },
  tabs: { flexDirection: "row", gap: space.s },
  tab: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderColor: colors.line, borderWidth: 1 },
  tabOn: { backgroundColor: colors.okSoft, borderColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  tabTextOn: { color: colors.accent },
  hint: { color: colors.muted, fontSize: 12 },
  notice: { color: colors.danger, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: space.s },
  input: { flex: 1, maxHeight: 120, minHeight: 44, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink, fontSize: 15, backgroundColor: colors.paper },
  send: { minWidth: 64, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent, paddingHorizontal: 14 },
  sendOff: { opacity: 0.4 },
  sendText: { color: colors.accentInk, fontWeight: "700", fontSize: 15 },
  count: { color: colors.muted, fontSize: 12, alignSelf: "flex-end" },
  over: { color: colors.danger, fontWeight: "700" },
  pressed: { opacity: 0.7 },
});
