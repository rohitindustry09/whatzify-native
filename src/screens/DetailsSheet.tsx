import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { KeyboardLift } from "../KeyboardLift";
import type { ChatContact } from "../api";
import { Badge, Banner, Button, Icon, Text, TextField, color, radius, space } from "../ui";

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
  const tooLong = notes.length > MAX_NOTES;
  const addTag = async () => {
    const clean = tag.trim();
    if (!clean || busy) return;
    if (await onTag(clean, true)) setTag("");
  };
  const tags = contact?.tags ?? [];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardLift style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.grip} />
          <Text variant="headingMd" accessibilityRole="header">Tags and notes</Text>
          {notice ? <Banner tone="critical">{notice}</Banner> : null}

          <View style={styles.group}>
            <Text variant="bodySm" weight="medium" tone="subdued">Tags (tap one to remove it)</Text>
            <View style={styles.tags}>
              {tags.map((t) => (
                <Pressable key={t} onPress={() => void onTag(t, false)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Remove tag ${t}`} hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }} style={styles.tag}>
                  <Badge tone="info">{t}</Badge>
                  <Icon name="x" size={14} tint={color.iconSecondary} />
                </Pressable>
              ))}
              {tags.length === 0 ? <Text variant="bodySm" tone="subdued">No tags yet.</Text> : null}
            </View>
            <View style={styles.row}>
              <View style={styles.grow}>
                <TextField value={tag} onChangeText={setTag} placeholder="New tag, for example vip" autoCapitalize="none" accessibilityLabel="New tag" onSubmitEditing={() => void addTag()} />
              </View>
              <Button variant="secondary" onPress={() => void addTag()} disabled={busy || !tag.trim()} accessibilityLabel="Add tag">Add</Button>
            </View>
          </View>

          <TextField
            label="Notes about this customer" value={notes} onChangeText={setNotes} rows={4} placeholder="For example: prefers delivery after 6 pm"
            error={tooLong ? `${notes.length}/${MAX_NOTES} - too long` : undefined} accessibilityLabel="Notes about this customer"
          />

          <View style={styles.row}>
            <Button variant="secondary" onPress={onClose}>Close</Button>
            <View style={styles.grow}>
              <Button variant="primary" fullWidth onPress={() => void onSaveNotes(notes)} disabled={busy || tooLong || unchanged}>Save notes</Button>
            </View>
          </View>
        </View>
      </KeyboardLift>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.backdrop, justifyContent: "flex-end" },
  sheet: { backgroundColor: color.bgSurface, borderTopLeftRadius: radius.r400, borderTopRightRadius: radius.r400, padding: space.s400, paddingTop: 0, gap: space.s300 },
  grip: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, marginVertical: space.s200, backgroundColor: color.borderSecondary },
  group: { gap: space.s200 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.s200, alignItems: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: space.s100 },
  row: { flexDirection: "row", gap: space.s200, alignItems: "center" },
  grow: { flex: 1 },
});
