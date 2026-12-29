import { useState } from "react";
import { Image, Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import { Icon, IconButton, Text, color, dialog, radius, space, type IconName } from "../ui";
import type { ChatMedia } from "../api";
import { deviceWords } from "../desktop";
import { isRiskyFile, kindLabel, noteText, sizeLabel } from "../mediaFormat";
import { useCachedPhoto } from "../useCachedPhoto";
import { VideoNote } from "./VideoNote";
import { VoiceNote } from "./VoiceNote";

const PHOTO = 220;
const ICON_BOX = 40;
const CLOSE_TOP = 48;

type Props = { media: ChatMedia; url: string };

/** What the customer sent, inside their chat bubble: the photo itself, a player for a voice note, or a tile for a video or file. */
export function MediaBubble({ media, url }: Props) {
  if (media.note || !url) return <Unavailable media={media} />;
  if (media.kind === "image") return <Photo media={media} url={url} />;
  if (media.kind === "audio") return <VoiceNote media={media} url={url} />; // plays in the chat, no browser
  if (media.kind === "video") return <VideoNote media={media} url={url} />; // plays inside the app, full screen
  return <FileTile media={media} url={url} />;
}

function Photo({ media, url }: Props) {
  const { uri, failed, retry, broken } = useCachedPhoto(media.id, media.mime, url);
  const [open, setOpen] = useState(false);

  if (failed) {
    return (
      <Pressable
        onPress={retry} accessibilityRole="button" accessibilityLabel="The photo could not be loaded. Tap to try again"
        style={[styles.tile, styles.tileOff]}
      >
        <View style={styles.iconBox}><Icon name="alertTriangle" size={20} tint={color.icon} /></View>
        <View style={styles.tileText}>
          <Text variant="bodyMd" weight="semibold">Photo</Text>
          <Text variant="bodySm" tone="subdued">Could not load it. Tap to try again.</Text>
        </View>
      </Pressable>
    );
  }

  // The empty square stays until the phone has its own copy, then the photo shows from the phone itself.
  return (
    <>
      <Pressable onPress={() => (uri ? setOpen(true) : undefined)} accessibilityRole="imagebutton" accessibilityLabel="Photo. Tap to open it full screen">
        <View style={styles.photo}>
          {uri ? <Image source={{ uri }} style={styles.photoImage} resizeMode="cover" onError={broken} /> : null}
        </View>
      </Pressable>
      <Modal visible={open && uri !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.viewer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close the photo" />
          <View style={styles.viewerBody} pointerEvents="none">
            {uri ? <Image source={{ uri }} style={styles.viewerImage} resizeMode="contain" /> : null}
          </View>
          <View style={styles.close}><IconButton name="x" label="Close the photo" onPress={() => setOpen(false)} large filled /></View>
        </View>
      </Modal>
    </>
  );
}

function FileTile({ media, url }: Props) {
  const label = kindLabel(media.kind);
  // A file with its own name shows what kind it is; a voice note or video is already named by its kind.
  const detail = [media.name ? label : "", sizeLabel(media.size)].filter(Boolean).join(" · ");
  const icon: IconName = media.kind === "document" ? "note" : "play";
  const open = () => {
    Linking.openURL(url).catch(() => dialog("Could not open it", "No app on this phone could open this file. Open the chat on a computer to get it.", [{ text: "OK" }]));
  };
  // A customer's file is untrusted: programs and scripts are never opened, and any other document asks first.
  const press = () => {
    if (isRiskyFile(media.name)) {
      dialog("This file was not opened", deviceWords("It is a kind of file that can run code on your phone, so Whatzify will not open it. Ask the customer to send a photo or a PDF instead."), [{ text: "OK" }]);
      return;
    }
    if (media.kind === "document") dialog("Open this file?", "It came from a customer. Only open it if you trust it.", [{ text: "Cancel", style: "cancel" }, { text: "Open", onPress: open }]);
    else open();
  };
  return (
    <Pressable
      onPress={press} accessibilityRole="button" accessibilityLabel={`${media.name ?? label}. ${detail}. Tap to open`}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
    >
      <View style={styles.iconBox}><Icon name={icon} size={20} tint={color.icon} /></View>
      <View style={styles.tileText}>
        <Text variant="bodyMd" weight="semibold" numberOfLines={2}>{media.name ?? label}</Text>
        <Text variant="bodySm" tone="subdued">{detail}{detail ? " · " : ""}Tap to open</Text>
      </View>
    </Pressable>
  );
}

function Unavailable({ media }: { media: ChatMedia }) {
  return (
    <View style={[styles.tile, styles.tileOff]} accessibilityRole="text">
      <View style={styles.iconBox}><Icon name="alertTriangle" size={20} tint={color.icon} /></View>
      <View style={styles.tileText}>
        <Text variant="bodyMd" weight="semibold">{kindLabel(media.kind)}</Text>
        <Text variant="bodySm" tone="subdued">{media.note ? noteText(media.note) : "This file is not available."}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: PHOTO, height: PHOTO, borderRadius: radius.r300, overflow: "hidden", backgroundColor: color.bgFillTransparentSecondary },
  photoImage: { width: "100%", height: "100%" },
  tile: { flexDirection: "row", alignItems: "center", gap: space.s200, minWidth: PHOTO, padding: space.s200, borderRadius: radius.r300, backgroundColor: color.bgFillTransparentSecondary },
  tilePressed: { opacity: 0.7 },
  tileOff: { backgroundColor: color.bgSurfaceCritical },
  iconBox: { width: ICON_BOX, height: ICON_BOX, borderRadius: radius.r300, alignItems: "center", justifyContent: "center", backgroundColor: color.bgSurface },
  tileText: { flex: 1, gap: space.s050 },
  viewer: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.94)" },
  viewerBody: { flex: 1, justifyContent: "center", padding: space.s200 },
  viewerImage: { width: "100%", height: "100%" },
  close: { position: "absolute", top: CLOSE_TOP, right: space.s300 },
});
