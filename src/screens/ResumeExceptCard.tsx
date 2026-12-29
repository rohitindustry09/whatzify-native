import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Api, ExceptChat } from "../api";
import { exceptFields, numberLabel, rowTitle } from "../resumeExcept";
import { Avatar, Button, Card, CardTitle, IconButton, Row, Text, space } from "../ui";
import { ChatPicker } from "./ChatPicker";

const SHOWN = 5; // the rest are in the popup, so a long list does not push the page down
type Props = {
  api: Api; token: string; chats: readonly ExceptChat[]; busy: boolean;
  /** Gives back what went wrong, or null when it was saved. */
  onSave: (fields: Record<string, string>) => Promise<string | null>;
  onSignedOut: () => void;
};

/** The chats auto-resume leaves alone: once you have replied there, the AI stays quiet however long you are away. */
export function ResumeExceptCard({ api, token, chats, busy, onSave, onSignedOut }: Props) {
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const save = async (fields: Record<string, string>) => {
    const wrong = await onSave(fields);
    if (wrong === null) setOpen(false);
    return wrong;
  };
  const bringBack = async (waId: string) => {
    if (busy) return;
    setRemoving(waId);
    await onSave(exceptFields({ add: [], remove: [waId] })); // the page says how it went
    setRemoving(null);
  };
  const more = chats.length - SHOWN;
  return (
    <Card>
      <CardTitle>Never auto-resume in these chats</CardTitle>
      <Text variant="bodySm" tone="subdued">Once you reply in one of these chats, the AI stays quiet in it, even when auto-resume is on.</Text>
      {chats.length > 0 ? (
        <View style={styles.rows}>
          {chats.slice(0, SHOWN).map((c, i, all) => {
            const title = rowTitle({ ...c, preview: "" });
            const number = numberLabel(c.phone);
            return (
              <Row
                key={c.waId} leading={<Avatar name={c.name} size={36} />} title={title} subtitle={title === number ? undefined : number} divider={i < all.length - 1}
                trailing={<IconButton name="x" label={`Let the AI resume with ${title} again`} busy={removing === c.waId} onPress={() => void bringBack(c.waId)} />}
              />
            );
          })}
        </View>
      ) : null}
      {more > 0 ? <Text variant="bodySm" tone="subdued">{`and ${more} more`}</Text> : null}
      <Button icon="plus" disabled={busy} onPress={() => setOpen(true)}>{chats.length === 0 ? "Select chats" : "Select or change chats"}</Button>
      <ChatPicker visible={open} api={api} token={token} saved={chats} busy={busy} onClose={() => setOpen(false)} onSave={save} onSignedOut={onSignedOut} />
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { marginHorizontal: -space.s400 }, // the rows have their own side space, so they line up with the card's edge
});
