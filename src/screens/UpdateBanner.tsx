import { StyleSheet, View } from "react-native";
import * as Updates from "expo-updates";
import type { Api } from "../api";
import type { UpdateOffer, UpdateStep } from "../appVersion";
import { Banner, space, Text } from "../ui";
import { ProgressBar } from "../ui/ProgressBar";
import { percentOf, progressText } from "../progressFormat";
import { useAppUpdate } from "../useAppUpdate";
import { useIdleFor } from "../useIdleFor";

const MB = 1024 * 1024;
const QUIET_MS = 8000;
const sizeText = (bytes: number | null): string => (bytes ? ` (${Math.max(1, Math.round(bytes / MB))} MB)` : "");

/** "A new version is available", at the top of Home: download inside the app, then Android's own Install screen. Gone when nothing is newer. */
export function UpdateBanner({ api, token }: { api: Api; token: string }) {
  const { offer, step, later, start, install } = useAppUpdate(api, token);
  if (!offer) return null;
  return (
    <View style={styles.wrap}>
      {offer.kind === "restart" ? <RestartBanner later={later} /> : <BuildBanner offer={offer} step={step} later={later} start={start} install={install} />}
    </View>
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

function BuildBanner({ offer, step, later, start, install }: { offer: Extract<UpdateOffer, { kind: "download" }>; step: UpdateStep; later: () => void; start: () => void; install: () => void }) {
  const downloading = step.phase === "downloading";
  const percent = step.phase === "downloading" ? percentOf(step.fraction) : null;
  const quiet = useIdleFor(percent, QUIET_MS, downloading); // no new bytes for a while: say so instead of looking frozen
  if (step.phase === "downloading") {
    const connecting = percent === null;
    const title = connecting ? `Downloading version ${offer.version}` : `Downloading version ${offer.version} · ${percent}%`;
    const how = connecting ? (quiet ? "Still connecting to the server…" : "Connecting to the server…") : progressText(step.fraction, offer.sizeBytes);
    const note = quiet && !connecting ? "Waiting for the connection…" : "Keep the app open until it finishes.";
    return (
      <Banner tone="info" title={title}>
        <View style={styles.progress}>
          <ProgressBar fraction={step.fraction} label={`Downloading version ${offer.version}`} />
          {how ? <Text variant="bodySm" tone="subdued">{how}</Text> : null}
          <Text variant="bodySm" tone="subdued">{note}</Text>
        </View>
      </Banner>
    );
  }
  if (step.phase === "preparing") {
    return (
      <Banner tone="info" title={`Version ${offer.version} downloaded`}>
        <View style={styles.progress}>
          <ProgressBar fraction={null} label="Preparing the update" />
          <Text variant="bodySm" tone="subdued">Opening Android's installer…</Text>
        </View>
      </Banner>
    );
  }
  if (step.phase === "ready") {
    return (
      <Banner tone="success" title={`Version ${offer.version} is ready to install`} action={{ label: "Install", onPress: install }} secondary={{ label: "Later", onPress: later }}>
        Confirm on the Android screen that opens. If Android asks, allow Whatzify to install apps. Your link to the store stays.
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
    <Banner tone="info" title={`Version ${offer.version} is available${sizeText(offer.sizeBytes)}`} action={{ label: "Download", onPress: start }} secondary={{ label: "Later", onPress: later }}>
      {offer.notes || "It downloads here in the app, then Android asks you to confirm the install."}
    </Banner>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.s400, paddingBottom: space.s200 },
  progress: { gap: space.s200 },
});
