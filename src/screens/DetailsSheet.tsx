import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ChatContact } from "../api";
import { colors, space } from "../theme";

type Props = {
  visible: boolean;
  contact: ChatContact | null;
  busy: boolean;
  notice: string | null;
  onClose: () => void;
  onTag: (text: string, on: boolean) => Promise<boolean>;
  onSaveNotes: (text: string) => Promise<boolean>;
};

const MAX_NOTES = 1000;

/** Tags and the chat's notes. Both are shown to everyone on your team, in the Shopify app too. */
export function DetailsSheet({ visible, contact, busy, notice, onClose, onTag, onSaveNotes }: Props) {
  const [tag, setTag] = useState("");
  const [notes, setNotes] = useState("");
  useEffect(() => { if (visible) setNotes(contact?.notes ?? ""); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps -- start from the saved notes each time it opens

  const unchanged = notes.trim() === (contact?.notes ?? "").trim(); // the server trims notes, so a trailing space is not a change
  const addTag = async () => {
    const clean = tag.trim();
    if (!clean || busy) return;
    if (await onTag(clean, true)) setTag("");
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.heading} accessibilityRole="header">Tags and notes</Text>
          {notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text> : null}

          <Text style={styles.label}>Tags (tap one to remove it)</Text>
          <View style={styles.tags}>
            {(contact?.tags ?? []).map((t) => (
              <Pressable key={t} onPress={() => void onTag(t, false)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Remove tag ${t}`} style={styles.tag}>
                <Text style={styles.tagText}>{t}  ✕</Text>
              </Pressable>
            ))}
            {(contact?.tags ?? []).length === 0 ? <Text style={styles.empty}>No tags yet.</Text> : null}
          </View>
          <View style={styles.row}>
            <TextInput value={tag} onChangeText={setTag} placeholder="New tag, for example vip" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" accessibilityLabel="New tag" onSubmitEditing={() => void addTag()} />
            <Pressable onPress={() => void addTag()} disabled={busy || !tag.trim()} accessibilityRole="button" accessibilityLabel="Add tag" style={[styles.button, (busy || !tag.trim()) && styles.off]}>
              <Text style={styles.buttonText}>Add</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Notes about this customer</Text>
          <TextInput value={notes} onChangeText={setNotes} multiline placeholder="For example: prefers delivery after 6 pm" placeholderTextColor={colors.muted} style={[styles.input, styles.notes]} accessibilityLabel="Notes about this customer" />
          {notes.length > MAX_NOTES ? <Text style={styles.notice}>{notes.length}/{MAX_NOTES} - too long</Text> : null}

          <View style={styles.row}>
            <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><Text style={styles.secondaryText}>Close</Text></Pressable>
            <Pressable
              onPress={() => void onSaveNotes(notes)}
              disabled={busy || notes.length > MAX_NOTES || unchanged}
              accessibilityRole="button"
              style={[styles.button, styles.grow, (busy || notes.length > MAX_NOTES || unchanged) && styles.off]}
            >
              <Text style={styles.buttonText}>Save notes</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(20,32,27,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: space.m, gap: space.s },
  heading: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  label: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  notice: { color: colors.danger, fontSize: 13 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  tag: { backgroundColor: colors.okSoft, borderRadius: 14, paddingVertical: 6, paddingHorizontal: 12 },
  tagText: { color: colors.accent, fontWeight: "600", fontSize: 13 },
  empty: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: "row", gap: space.s, alignItems: "center" },
  input: { flex: 1, minHeight: 44, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink, fontSize: 15, backgroundColor: colors.paper },
  notes: { flex: 0, minHeight: 90, maxHeight: 160, textAlignVertical: "top" },
  button: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent, paddingHorizontal: space.m },
  grow: { flex: 1 },
  off: { opacity: 0.4 },
  buttonText: { color: colors.accentInk, fontWeight: "700", fontSize: 15 },
  secondary: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", borderColor: colors.line, borderWidth: 1, paddingHorizontal: space.m },
  secondaryText: { color: colors.ink, fontWeight: "600", fontSize: 15 },
  pressed: { opacity: 0.7 },
});
