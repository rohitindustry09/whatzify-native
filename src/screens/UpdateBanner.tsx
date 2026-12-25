import { StyleSheet, View } from "react-native";
import * as Updates from "expo-updates";
import type { Api } from "../api";
import type { UpdateOffer, UpdateStep } from "../appVersion";
import { Banner, color, FadeIn, space, Text } from "../ui";
import { BANNER_STYLES } from "../ui/tones";
import { ProgressBar } from "../ui/ProgressBar";
import { percentOf } from "../progressFormat";
import { downloadView, downloadedView } from "../updateBannerView";
import { useAppUpdate } from "../useAppUpdate";
import { useIdleFor } from "../useIdleFor";

const MB = 1024 * 1024;
const QUIET_MS = 8000;
const sizeText = (bytes: number | null): string => (bytes ? ` (${Math.max(1, Math.round(bytes / MB))} MB)` : "");

/**
 * "A new version is available", pinned above every page so a download can be watched from anywhere, not only from Home. It downloads inside the app,
 * then hands the file to Android's own Install screen. Gone when nothing is newer. It lives in LinkedApp, outside the page that slides, so it never
 * moves with a page, scrolls away, or restarts when you change tabs.
 */
export function UpdateBanner({ api, token }: { api: Api; token: string }) {
  const { offer, step, later, start, install } = useAppUpdate(api, token);
  if (!offer) return null;
  return (
    <FadeIn fill={false} style={styles.wrap}>
      {offer.kind === "restart" ? <RestartBanner later={later} /> : <BuildBanner offer={offer} step={step} later={later} start={start} install={install} />}
    </FadeIn>
  );
}

function RestartBanner({ later }: { later: () => void }) {
  const restart = () => { void Updates.reloadAsync().catch(() => undefined); }; // if it cannot restart, the update simply applies the next time the app opens
  return (
    <Banner tone="success" title="An update is ready" action={{ label: "Restart now", onPress: restart }} secondary={{ label: "Later", onPress: later }}>
      The newest screens are downloaded. Restart the app to use them.
    </Banner>
  );
}

/** The bar and the one line under it. Downloading and preparing share this exact shape, so the banner keeps its height from the first byte to the installer. */
function Progress({ fraction, label, note, size }: { fraction: number | null; label: string; note: string; size: string }) {
  return (
    <View style={styles.progress}>
      <ProgressBar fraction={fraction} label={label} track={color.bgSurface} />
      <View style={styles.meta}>
        <Text variant="bodySm" tone="subdued" style={styles.note} numberOfLines={1}>{note}</Text>
        {size ? <Text variant="bodySm" tone="subdued" style={styles.size} numberOfLines={1}>{size}</Text> : null}
      </View>
    </View>
  );
}

function BuildBanner({ offer, step, later, start, install }: { offer: Extract<UpdateOffer, { kind: "download" }>; step: UpdateStep; later: () => void; start: () => void; install: () => void }) {
  const downloading = step.phase === "downloading";
  const percent = step.phase === "downloading" ? percentOf(step.fraction) : null;
  const quiet = useIdleFor(percent, QUIET_MS, downloading); // no new bytes for a while: say so instead of looking frozen
  if (step.phase === "downloading") {
    const view = downloadView({ version: offer.version, fraction: step.fraction, sizeBytes: offer.sizeBytes, quiet });
    return (
      <Banner tone="info" icon="import" title={view.title} trailing={view.percent} live={false}>
        <Progress fraction={step.fraction} label={view.label} note={view.note} size={view.size} />
      </Banner>
    );
  }
  if (step.phase === "preparing") {
    const view = downloadedView({ version: offer.version, sizeBytes: offer.sizeBytes });
    return (
      <Banner tone="info" icon="import" title={view.title} trailing={view.percent} live={false}>
        <Progress fraction={view.fraction} label={view.label} note={view.note} size={view.size} />
      </Banner>
    );
  }
  if (step.phase === "ready") {
    return (
      <Banner tone="success" title={`Version ${offer.version} is ready to install`} action={{ label: "Install", onPress: install }} secondary={{ label: "Later", onPress: later }}>
        Confirm on the Android screen. If it asks, allow Whatzify to install apps. Your store link stays.
      </Banner>
    );
  }
  if (step.phase === "failed") {
    return (
      <Banner tone="critical" title="Could not update" action={{ label: "Try again", onPress: start }} secondary={{ label: "Later", onPress: later }}>
        {step.message}
      </Banner>
    );
  }
  return (
    <Banner tone="info" icon="import" title={`Version ${offer.version} is available${sizeText(offer.sizeBytes)}`} action={{ label: "Download", onPress: start }} secondary={{ label: "Later", onPress: later }}>
      <Text variant="bodyMd" style={styles.notes} numberOfLines={2}>{offer.notes || "It downloads here in the app, then Android asks you to confirm the install."}</Text>
    </Banner>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.s400, paddingTop: space.s200 },
  progress: { gap: space.s150, paddingTop: space.s100 },
  meta: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  note: { flex: 1 },
  notes: { color: BANNER_STYLES.info.ink }, // release notes can be long: two lines here, so the banner stays small on every page
  size: { textAlign: "right", fontVariant: ["tabular-nums"] }, // takes only the room it needs, so the note beside it keeps the rest
});
