import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import type { Api } from "./api";
import { dismissKey, pickUpdate, type UpdateOffer } from "./appVersion";
import { memoryFor } from "./updateMemory";

const RECHECK_MS = 15 * 60_000; // looking again each time the app comes forward would be wasteful, so at most this often

/** The version this build was made with (set in app.json). */
export const installedVersion = (): string => Constants.expoConfig?.version ?? "0.0.0";

/**
 * Tells the app when something newer exists. Two kinds: a screen update that was downloaded in the background and only needs a restart
 * (Expo's own updater), and a newer build of the whole app that the server knows about (it has to be downloaded and installed).
 * Both are quietly absent in a development session, where there is nothing to update.
 * What was learned and what the user sent away with "Later" lives in `updateMemory`, so coming back to Home does not forget it.
 */
export function useAppUpdate(api: Api, token: string): { offer: UpdateOffer | null; later: () => void } {
  const { isUpdatePending } = Updates.useUpdates();
  const memory = memoryFor(token);
  const [release, setRelease] = useState(memory.release);
  const [dismissed, setDismissed] = useState(memory.dismissed);

  const check = useCallback(async () => {
    const mine = memoryFor(token);
    if (Date.now() - mine.lastCheck < RECHECK_MS) return;
    mine.lastCheck = Date.now();
    const result = await api.release(token);
    if (!result.ok) { mine.lastCheck = 0; return; } // offline or a hiccup: the next time the app comes forward tries again
    mine.release = Platform.OS === "ios" ? result.release.ios : result.release.android;
    setRelease(mine.release);
  }, [api, token]);

  useEffect(() => {
    void check();
    const watch = AppState.addEventListener("change", (state) => { if (state === "active") void check(); });
    return () => watch.remove();
  }, [check]);

  const offer = pickUpdate({ restartReady: isUpdatePending, current: installedVersion(), release, dismissed });
  const later = useCallback(() => {
    if (!offer) return;
    const mine = memoryFor(token);
    mine.dismissed = [...mine.dismissed, dismissKey(offer)];
    setDismissed(mine.dismissed);
  }, [offer, token]);
  return { offer, later };
}
