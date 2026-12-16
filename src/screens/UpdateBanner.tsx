import { Linking, StyleSheet, View } from "react-native";
import * as Updates from "expo-updates";
import type { Api } from "../api";
import { Banner, space } from "../ui";
import { useAppUpdate } from "../useAppUpdate";

/** "A new version is available", at the top of Home. Gone when there is nothing newer, and "Later" sends it away until the next news. */
export function UpdateBanner({ api, token }: { api: Api; token: string }) {
  const { offer, later } = useAppUpdate(api, token);
  if (!offer) return null;
  const restart = offer.kind === "restart";
  const act = () => {
    if (offer.kind === "restart") void Updates.reloadAsync().catch(() => undefined); // if it cannot restart, the update simply applies the next time the app opens
    else void Linking.openURL(offer.url).catch(() => undefined);
  };
  return (
    <View style={styles.wrap}>
      <Banner
        tone={restart ? "success" : "info"}
        title={restart ? "An update is ready" : `Version ${offer.kind === "download" ? offer.version : ""} is available`}
        action={{ label: restart ? "Restart now" : "Download", onPress: act }}
        secondary={{ label: "Later", onPress: later }}
      >
        {restart ? "The newest screens are downloaded. Restart the app to use them." : offer.notes || "Download it, then open the file to install it over this app. Your link to the store stays."}
      </Banner>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.s400, paddingBottom: space.s200 },
});
