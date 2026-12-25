import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { KeyboardLift } from "../KeyboardLift";
import { MAX_REPLY_CHARS } from "../chatActions";
import { FONT_FAMILY, Icon, IconButton, Text, TOUCH, color, radius, space, typeScale } from "../ui";

type Props = {
  uri: string | null; // null = closed
  startCaption: string;
  busy: boolean;
  problem: string | null;
  onClose: () => void;
  onSend: (caption: string) => void;
};

/** The copied picture, shown before it goes out: look at it, add a caption if you like, then Send. Nothing is sent until then. */
export function PictureSheet({ uri, startCaption, busy, problem, onClose, onSend }: Props) {
  const [caption, setCaption] = useState("");
  const [shown, setShown] = useState<string | null>(null); // kept while the sheet fades away
  useEffect(() => { if (uri) { setShown(uri); setCaption(startCaption); } }, [uri]); // the caption starts from what was typed, then belongs to this sheet
  const sendable = uri !== null && !busy;

  return (
    <Modal visible={uri !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardLift style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close without sending" />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.head}>
            <Text variant="headingMd" accessibilityRole="header">Send picture</Text>
            <IconButton name="x" label="Close without sending" onPress={onClose} />
          </View>
          <View style={styles.frame}>
            {shown ? <Image source={{ uri: shown }} style={styles.image} resizeMode="contain" accessibilityLabel="The picture you are about to send" /> : null}
          </View>
          {problem ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{problem}</Text> : null}
          <View style={styles.row}>
            <TextInput
              value={caption} onChangeText={setCaption} multiline maxLength={MAX_REPLY_CHARS} placeholder="Add a caption (optional)" placeholderTextColor={color.textSecondary}
              accessibilityLabel="Caption" style={styles.input}
            />
            <Pressable
              onPress={() => onSend(caption.trim())} disabled={!sendable} accessibilityRole="button" accessibilityLabel="Send picture" accessibilityState={{ disabled: !sendable, busy }}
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
  row: { flexDirection: "row", alignItems: "flex-end", gap: space.s200 },
  input: {
    flex: 1, maxHeight: 96, minHeight: TOUCH, borderRadius: radius.r300, paddingHorizontal: space.s300, paddingVertical: space.s200,
    color: color.text, backgroundColor: color.inputBgSurface, fontFamily: FONT_FAMILY.regular, fontSize: typeScale.bodyMd.fontSize, lineHeight: typeScale.bodyMd.lineHeight,
  },
  send: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: color.bgFillBrand },
  sendOff: { backgroundColor: color.bgFillDisabled },
  sendPressed: { backgroundColor: color.bgFillBrandHover },
});
