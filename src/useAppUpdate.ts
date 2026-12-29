import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import type { Api } from "./api";
import { apkIo } from "./apkIo";
import { downloadAndInstall, installDownloaded } from "./apkUpdate";
import { dismissKey, isBusy, pickUpdate, stepFor, type UpdateOffer, type UpdateStep } from "./appVersion";
import { desktop } from "./desktop";
import { announceChange, liveMemory, memoryFor, subscribeUpdate } from "./updateMemory";

const MIN_GAP_MS = 30_000; // coming forward again right away must not ask the server twice
const POLL_MS = 60_000; // while the app is open and in front, look once a minute

/** The version this build was made with (set in app.json). */
export const installedVersion = (): string => Constants.expoConfig?.version ?? "0.0.0";

/**
 * Tells the app when something newer exists. Two kinds: a screen update that was downloaded in the background and only needs a restart
 * (Expo's own updater), and a newer build of the whole app that the server knows about (downloaded here and installed through Android).
 * It looks when the app opens or comes forward, once a minute while it is open, and at once when a notification says there is a new version.
 * What was learned, what the user sent away with "Later" and how far a download got lives in `updateMemory`, so coming back to Home does not forget it.
 */
export function useAppUpdate(api: Api, token: string): { offer: UpdateOffer | null; step: UpdateStep; later: () => void; start: () => void; install: () => void } {
  const { isUpdatePending } = Updates.useUpdates();
  const [, redraw] = useState(0);
  const memory = memoryFor(token);

  const check = useCallback(async (force: boolean) => {
    if (desktop) return; // the server only announces phone builds
    const mine = memoryFor(token);
    if (!force && Date.now() - mine.lastCheck < MIN_GAP_MS) return;
    mine.lastCheck = Date.now();
    const result = await api.release(token);
    const now = liveMemory(token);
    if (!now) return; // the phone was unlinked while the server was answering: that answer is not for the new link
    if (!result.ok) { mine.lastCheck = 0; return; } // offline or a hiccup: the next look tries again
    if (isBusy(now.step)) return; // keep the notice for the build being downloaded, whatever the server says now
    now.release = Platform.OS === "ios" ? result.release.ios : result.release.android;
    announceChange();
  }, [api, token]);

  useEffect(() => {
    void check(false);
    const watch = AppState.addEventListener("change", (state) => { if (state === "active") void check(false); });
    const timer = setInterval(() => { if (AppState.currentState === "active") void check(false); }, POLL_MS);
    const hear = subscribeUpdate(() => {
      redraw((n) => n + 1);
      const mine = memoryFor(token);
      if (mine.recheck) { mine.recheck = false; void check(true); }
    });
    return () => { watch.remove(); clearInterval(timer); hear(); };
  }, [check, token]);

  const offer = pickUpdate({ restartReady: isUpdatePending, current: installedVersion(), release: memory.release, dismissed: memory.dismissed, step: memory.step });
  const step = offer?.kind === "download" ? stepFor(memory.step, offer.version) : ({ phase: "idle" } as UpdateStep);

  const later = useCallback(() => {
    if (!offer) return;
    const mine = memoryFor(token);
    mine.dismissed = [...mine.dismissed, dismissKey(offer)];
    announceChange();
  }, [offer, token]);

  const report = useCallback((next: UpdateStep) => {
    const mine = liveMemory(token);
    if (!mine) { // an old link's download finished after unlinking: its file is of no use to the new link
      if (next.phase === "ready") void apkIo.current.remove(next.uri).catch(() => undefined);
      return;
    }
    mine.step = next;
    announceChange();
  }, [token]);

  const start = useCallback(() => {
    const current = liveMemory(token)?.step;
    if (offer?.kind !== "download" || (current && isBusy(current))) return; // read now, not from the last drawing, so a quick second tap does nothing
    void downloadAndInstall({ target: api.downloadTarget(token), version: offer.version, sizeBytes: offer.sizeBytes, linked: () => liveMemory(token) !== null }, apkIo.current, report);
  }, [api, token, offer, report]);

  const install = useCallback(() => {
    if (step.phase !== "ready") return;
    report({ phase: "preparing", version: step.version });
    void installDownloaded({ version: step.version, uri: step.uri }, apkIo.current).then(report);
  }, [step, report]);

  return { offer, step, later, start, install };
}
