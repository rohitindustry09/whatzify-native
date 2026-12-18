/** What the server says the newest build is. The file itself is fetched through the server, so there is no link here. */
export type ReleaseInfo = { version: string; notes: string; sizeBytes: number | null };
export type UpdateOffer = { kind: "restart" } | { kind: "download"; version: string; notes: string; sizeBytes: number | null };

/** Where a download stands. `version` says which build it belongs to, so a newer announcement never inherits an old one's progress. */
export type UpdateStep =
  | { phase: "idle" }
  | { phase: "downloading"; version: string; fraction: number | null }
  | { phase: "preparing"; version: string } // every byte is here: the file is being checked and Android's installer is opening
  | { phase: "ready"; version: string; uri: string }
  | { phase: "failed"; version: string; message: string };

const PLAIN = /^\d+(\.\d+){0,3}$/;

export const isPlainVersion = (version: string): boolean => PLAIN.test(version);

const parts = (version: string): number[] | null => (PLAIN.test(version) ? version.split(".").map(Number) : null);

/** True when `latest` is a higher version than `current`. Anything that is not plain dotted numbers is never "newer". */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parts(latest), b = parts(current);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

export const dismissKey = (offer: UpdateOffer): string => (offer.kind === "restart" ? "restart" : `download:${offer.version}`);

/** True while something is happening that a second tap or a fresh look at the server must not disturb. */
export const isBusy = (step: UpdateStep): boolean => step.phase === "downloading" || step.phase === "preparing";

/** The step only counts for the build it was started for: for any other version the phone starts from the beginning. */
export const stepFor = (step: UpdateStep, version: string): UpdateStep => (step.phase !== "idle" && step.version === version ? step : { phase: "idle" });

/**
 * What, if anything, the app should tell the user about. A newer build wins over a ready restart: a restart only brings the
 * screens of the build that is installed, so it cannot reach a newer build. `dismissed` holds the notices the user sent away with "Later",
 * but a download that is already under way is always shown.
 */
export function pickUpdate(input: { restartReady: boolean; current: string; release: ReleaseInfo | null; dismissed: readonly string[]; step?: UpdateStep }): UpdateOffer | null {
  const { restartReady, current, release, dismissed, step } = input;
  if (release && isNewerVersion(release.version, current)) {
    const offer: UpdateOffer = { kind: "download", version: release.version, notes: release.notes, sizeBytes: release.sizeBytes };
    const underWay = step !== undefined && stepFor(step, release.version).phase !== "idle";
    if (underWay || !dismissed.includes(dismissKey(offer))) return offer;
  }
  if (restartReady && !dismissed.includes("restart")) return { kind: "restart" };
  return null;
}
