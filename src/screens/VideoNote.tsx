import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { Icon, IconButton, Text, color, radius, space } from "../ui";
import type { ChatMedia } from "../api";
import { VIDEO_LOAD_LIMIT_MS, videoLabel, videoLine, videoState, type VideoState } from "../videoFormat";
import { voices } from "../voiceRegistry";

const POSTER = 220;
const DISC = 52;
const CLOSE_TOP = 48;
const DARK = "#1A1A1A";
const ON_DARK = "#FFFFFF";

type Props = { media: ChatMedia; url: string };

// A plain style object, not a registered one: the browser preview hands this straight to a div, which cannot read a registered style.
const FILL: ViewStyle = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };

/** A customer's video, played inside the app: a tile in the chat, and a full-screen player with its own controls when you tap it. */
export function VideoNote({ media, url }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={videoLabel("idle")} style={({ pressed }) => [styles.poster, pressed && styles.pressed]}>
        <View style={styles.disc}><Icon name="play" size={24} tint={ON_DARK} /></View>
        <View style={styles.caption}><Text variant="bodySm" tone="inverse">{videoLine("idle", media.size)}</Text></View>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        {/* The player only exists while it is open: no download starts before the tap, and closing lets go of it. */}
        {open ? <Viewer media={media} url={url} onClose={() => setOpen(false)} /> : null}
      </Modal>
    </>
  );
}

function Viewer({ media, url, onClose }: Props & { onClose: () => void }) {
  // The link is fixed when it opens: a fresh signed link arriving mid-video must not restart it. Only "try again" uses the newest one.
  const [src] = useState(url);
  const player = useVideoPlayer({ uri: src }, (p) => { p.play(); });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const [waited, setWaited] = useState(false);
  const id = media.id;
  const stop = useCallback(() => player.pause(), [player]);

  // On a computer the first play() comes before the picture is on the screen and is lost, so it is asked again here. A phone is already playing.
  useEffect(() => { player.play(); }, [player]);

  // Starting a video stops a voice note that was playing, and the other way round.
  useEffect(() => {
    voices.claim(id, stop);
    return () => voices.release(id);
  }, [id, stop]);

  useEffect(() => {
    if (status === "readyToPlay" || waited) return undefined;
    const timer = setTimeout(() => setWaited(true), VIDEO_LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [status, waited]);

  const state: VideoState = videoState(status, waited);
  const retry = () => {
    setWaited(false);
    player.replace({ uri: url });
    voices.claim(id, stop);
    player.play();
  };

  return (
    <View style={styles.viewer}>
      <VideoView player={player} style={FILL} nativeControls contentFit="contain" />
      {state === "loading" ? <View style={styles.center} pointerEvents="none"><ActivityIndicator size="large" color={ON_DARK} /></View> : null}
      {state === "failed" ? (
        <Pressable style={styles.center} onPress={retry} accessibilityRole="button" accessibilityLabel={videoLabel("failed")}>
          <View style={styles.disc}><Icon name="alertTriangle" size={24} tint={ON_DARK} /></View>
          <Text variant="bodyMd" tone="inverse">{videoLine("failed", media.size)}</Text>
        </Pressable>
      ) : null}
      <View style={styles.close}><IconButton name="x" label="Close the video" onPress={onClose} large filled /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { width: POSTER, height: POSTER, borderRadius: radius.r300, overflow: "hidden", backgroundColor: DARK, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255, 255, 255, 0.22)" },
  caption: { position: "absolute", left: space.s200, bottom: space.s200 },
  viewer: { flex: 1, backgroundColor: "#000000" },
  center: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", gap: space.s200 },
  close: { position: "absolute", top: CLOSE_TOP, right: space.s300 },
});
