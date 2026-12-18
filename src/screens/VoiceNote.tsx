import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Icon, Text, color, radius, space } from "../ui";
import { ProgressBar } from "../ui/ProgressBar";
import type { ChatMedia } from "../api";
import { sizeLabel } from "../mediaFormat";
import { fractionFromTap, playedFraction, timeText } from "../voiceFormat";
import { useSmoothFraction } from "../useSmoothFraction";
import { voices } from "../voiceRegistry";

const BUTTON = 40;
const BAR_HIT = 24; // the tap area around the thin bar
const BAR = 6;
const MIN_WIDTH = 220;
const LOAD_LIMIT_MS = 12_000; // a voice note that has not loaded by now is reported instead of spinning forever

type Props = { media: ChatMedia; url: string };

/** A customer's voice note, played right in the chat: play or pause, a progress bar you can tap to jump, and the time. */
export function VoiceNote({ media, url }: Props) {
  // Nothing is downloaded until the first tap, so a chat full of voice notes costs no data just by being opened.
  const [started, setStarted] = useState(false);
  const still = useRef(new Animated.Value(0)).current;
  if (!started) {
    return <Face playing={false} loading={false} failed={false} current={0} duration={0} progress={still} caption={sizeLabel(media.size)} onToggle={() => setStarted(true)} />;
  }
  return <Live media={media} url={url} />;
}

function Live({ media, url }: Props) {
  // The link is fixed at the first tap. The server hands out a fresh signed link every few hours, and a new link would otherwise swap the
  // player and start it again by itself. Only "try again" uses the newest link.
  const [src] = useState(url);
  const player = useAudioPlayer({ uri: src }, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [failed, setFailed] = useState(false);
  const id = media.id;
  const stop = useCallback(() => player.pause(), [player]);

  // The first tap starts it. It plays through the speaker even when the phone is on silent, like WhatsApp does.
  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    voices.claim(id, stop);
    player.play();
    return () => voices.release(id);
  }, [id, player, stop]);

  useEffect(() => {
    if (status.isLoaded || failed) return undefined;
    const timer = setTimeout(() => setFailed(true), LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [status.isLoaded, failed]);

  // A clip that loads after the wait is over is fine: clear the "failed" notice instead of showing it over audio that is playing.
  useEffect(() => { if (status.isLoaded) setFailed(false); }, [status.isLoaded]);

  // At the end it rewinds, so the next tap plays it again from the start.
  useEffect(() => {
    if (!status.didJustFinish) return;
    voices.release(id);
    void player.seekTo(0);
  }, [status.didJustFinish, id, player]);

  const toggle = () => {
    if (!status.isLoaded && !failed) return; // still loading: it will play by itself, and a second play() would only confuse it
    if (failed) {
      setFailed(false);
      player.replace({ uri: url });
      voices.claim(id, stop);
      player.play();
      return;
    }
    if (status.playing) {
      player.pause();
      return;
    }
    voices.claim(id, stop);
    if (status.duration > 0 && status.currentTime >= status.duration - 0.2) void player.seekTo(0);
    player.play();
  };

  const seek = (fraction: number) => {
    if (status.duration > 0) void player.seekTo(fraction * status.duration);
  };

  const loading = !status.isLoaded && !failed;
  const progress = useSmoothFraction({ current: status.currentTime, duration: status.duration, playing: status.playing });
  return (
    <Face
      playing={status.playing} loading={loading} failed={failed} current={status.currentTime} duration={status.duration}
      progress={progress} caption={sizeLabel(media.size)} onToggle={toggle} onSeek={seek}
    />
  );
}

type FaceProps = {
  playing: boolean; loading: boolean; failed: boolean; current: number; duration: number; progress: Animated.Value; caption: string;
  onToggle: () => void; onSeek?: (fraction: number) => void;
};

function Face({ playing, loading, failed, current, duration, progress, caption, onToggle, onSeek }: FaceProps) {
  const [width, setWidth] = useState(0);
  const fill = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"], extrapolate: "clamp" });
  const line = failed ? "Could not play it. Tap to try again." : loading ? "Loading…" : playing || current > 0 ? timeText(current, duration) : ["Voice message", caption].filter(Boolean).join(" · ");
  const label = failed ? "The voice message could not be played. Tap to try again" : loading ? "Loading the voice message" : playing ? "Pause the voice message" : "Play the voice message";
  const seekable = Boolean(onSeek) && duration > 0;
  return (
    <View style={[styles.tile, failed && styles.tileOff]}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        {failed ? <Icon name="alertTriangle" size={20} tint={color.icon} /> : playing ? <PauseMark /> : <Icon name="play" size={20} tint={color.icon} />}
      </Pressable>
      <View style={styles.body}>
        <Pressable
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          onPress={(e: GestureResponderEvent) => onSeek?.(fractionFromTap(e.nativeEvent.locationX, width))}
          disabled={!seekable}
          accessibilityRole="progressbar" accessibilityLabel="Voice message progress" accessibilityHint={seekable ? "Tap to jump to a place" : undefined}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(playedFraction(current, duration) * 100) }}
          style={styles.hit}
        >
          {loading
            ? <ProgressBar fraction={null} label="Loading the voice message" />
            : <View style={styles.track}><Animated.View style={[styles.fill, { width: fill }]} /></View>}
        </Pressable>
        <Text variant="bodySm" tone="subdued">{line}</Text>
      </View>
    </View>
  );
}

function PauseMark() {
  return <View style={styles.pause}><View style={styles.bar} /><View style={styles.bar} /></View>;
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: space.s200, minWidth: MIN_WIDTH, padding: space.s200, borderRadius: radius.r300, backgroundColor: color.bgFillTransparentSecondary },
  tileOff: { backgroundColor: color.bgSurfaceCritical },
  button: { width: BUTTON, height: BUTTON, borderRadius: radius.rfull, alignItems: "center", justifyContent: "center", backgroundColor: color.bgSurface },
  pressed: { opacity: 0.7 },
  body: { flex: 1, minWidth: 0 },
  hit: { height: BAR_HIT, justifyContent: "center" },
  track: { height: BAR, borderRadius: radius.rfull, backgroundColor: color.bgFillSecondary, overflow: "hidden" },
  fill: { height: BAR, borderRadius: radius.rfull, backgroundColor: color.bgInverse },
  pause: { flexDirection: "row", gap: 4 },
  bar: { width: 4, height: 14, borderRadius: 2, backgroundColor: color.icon },
});
