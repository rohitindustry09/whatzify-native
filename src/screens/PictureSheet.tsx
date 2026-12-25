import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { KeyboardLift } from "../KeyboardLift";
import { useLock } from "../LockGate";
import { MAX_REPLY_CHARS } from "../chatActions";
import { sheetTitle } from "../pickedPhotos";
import type { Outgoing } from "../useOutgoingPictures";
import { FONT_FAMILY, Icon, IconButton, Text, TOUCH, color, radius, space, typeScale } from "../ui";

type Props = {
  outgoing: Outgoing | null; // null = closed
  busy: boolean;
  problem: string | null;
  onCaption: (text: string) => void;
  onRemove: (index: number) => void;
  onClose: () => void;
  onSend: () => void;
};

const THUMB = 56;

/** The pictures you copied or chose, shown before they go out: look at them, take one out, add a caption if you like, then Send. Nothing is sent until then. */
export function PictureSheet({ outgoing, busy, problem, onCaption, onRemove, onClose, onSend }: Props) {
  const { locked } = useLock(); // this sheet floats above the lock screen, so it waits until the app is unlocked
  const [last, setLast] = useState<Outgoing | null>(null); // kept while the sheet fades away
  const [picked, setPicked] = useState(0);
  useEffect(() => { if (outgoing) setLast(outgoing); }, [outgoing]);
  const view = outgoing ?? last;
  const photos = view?.photos ?? [];
  const at = Math.min(picked, Math.max(0, photos.length - 1));
  useEffect(() => { setPicked(0); }, [outgoing === null, busy]); // a new set, or sending, starts at the first one
  const sendable = outgoing !== null && !busy;
  const many = (view?.total ?? 0) > 1;
  const title = useRef("");
  if (outgoing) title.current = sheetTitle({ left: photos.length, total: outgoing.total, sending: busy }); // stays as it was while the sheet fades away

  return (
    <Modal visible={outgoing !== null && !locked} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardLift style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close without sending" />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.head}>
            <Text variant="headingMd" accessibilityRole="header" accessibilityLiveRegion="polite">{title.current}</Text>
            <IconButton name="x" label={busy && many ? "Close and stop sending the rest" : "Close without sending"} onPress={onClose} />
          </View>
          <View style={styles.frame}>
            {photos[at] ? <Image source={{ uri: photos[at] }} style={styles.image} resizeMode="contain" accessibilityLabel={many ? `Photo ${at + 1} of ${photos.length}` : "The picture you are about to send"} /> : null}
            {photos.length > 1 && !busy ? (
              <View style={styles.remove}><IconButton name="delete" label="Take this photo out" onPress={() => onRemove(at)} filled /></View>
            ) : null}
          </View>
          {many ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow} keyboardShouldPersistTaps="handled">
              {photos.map((photo, i) => (
                <Pressable
                  key={`${photo.length}:${photo.slice(-24)}:${i}`} onPress={() => setPicked(i)} disabled={busy} accessibilityRole="button"
                  accessibilityLabel={`Show photo ${i + 1} of ${photos.length}`} accessibilityState={{ selected: i === at }} style={[styles.thumb, i === at && styles.thumbOn]}
                >
                  <Image source={{ uri: photo }} style={styles.thumbImage} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {problem ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{problem}</Text> : null}
          <View style={styles.row}>
            <TextInput
              value={view?.caption ?? ""} onChangeText={onCaption} editable={!busy} multiline maxLength={MAX_REPLY_CHARS} placeholder={many ? "Caption for the first photo" : "Add a caption (optional)"} placeholderTextColor={color.textSecondary}
              accessibilityLabel="Caption" style={styles.input}
            />
            <Pressable
              onPress={onSend} disabled={!sendable} accessibilityRole="button" accessibilityLabel={photos.length > 1 ? `Send ${photos.length} photos` : "Send picture"} accessibilityState={{ disabled: !sendable, busy }}
              style={({ pressed }) => [styles.send, !sendable && styles.sendOff, pressed && sendable && styles.sendPressed]}
            >
              {busy ? <ActivityIndicator color={color.textDisabled} /> : <Icon name="send" size={20} tint={color.textBrandOnBgFill} />}
            </Pressable>
          </View>
        </View>
      </KeyboardLift>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.backdrop, alignItems: "center", justifyContent: "center", paddingHorizontal: space.s400 },
  card: { width: "100%", maxWidth: 420, maxHeight: "86%", gap: space.s300, padding: space.s400, borderRadius: radius.r400, backgroundColor: color.bgSurface },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  frame: { height: 300, flexShrink: 1, borderRadius: radius.r300, overflow: "hidden", backgroundColor: color.inputBgSurface },
  image: { width: "100%", height: "100%" },
  remove: { position: "absolute", top: space.s200, right: space.s200 },
  strip: { flexGrow: 0 },
  stripRow: { gap: space.s200 },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.r200, borderWidth: 2, borderColor: "transparent", overflow: "hidden" },
  thumbOn: { borderColor: color.borderFocus },
  thumbImage: { width: "100%", height: "100%" },
  row: { flexDirection: "row", alignItems: "flex-end", gap: space.s200 },
  input: {
    flex: 1, maxHeight: 96, minHeight: TOUCH, borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200,
    color: color.text, backgroundColor: color.inputBgSurface, fontFamily: FONT_FAMILY.regular, fontSize: typeScale.bodyMd.fontSize, lineHeight: typeScale.bodyMd.lineHeight,
  },
  send: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillBrand },
  sendOff: { backgroundColor: color.bgFillDisabled },
  sendPressed: { backgroundColor: color.bgFillBrandHover },
});
