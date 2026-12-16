import { StyleSheet, View } from "react-native";
import * as Updates from "expo-updates";
import type { Api } from "../api";
import type { UpdateOffer, UpdateStep } from "../appVersion";
import { Banner, space, Text } from "../ui";
import { ProgressBar } from "../ui/ProgressBar";
import { useAppUpdate } from "../useAppUpdate";

const MB = 1024 * 1024;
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
  if (step.phase === "downloading") {
    const percent = step.fraction === null ? "" : ` ${Math.round(step.fraction * 100)}%`;
    return (
      <Banner tone="info" title={`Downloading version ${offer.version}${percent}`}>
        <View style={styles.progress}>
          <ProgressBar fraction={step.fraction} label={`Downloading version ${offer.version}`} />
          <Text variant="bodySm" tone="subdued">Keep the app open until it finishes.</Text>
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
