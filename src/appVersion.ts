export type ReleaseInfo = { version: string; url: string; notes: string };
export type UpdateOffer = { kind: "restart" } | { kind: "download"; version: string; url: string; notes: string };

const PLAIN = /^\d+(\.\d+){0,3}$/;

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

// A build is only ever downloaded from Expo's own site (every APK here is built by Expo's build service), so a wrong or tampered
// entry on the server cannot send the phone to an arbitrary file. The text right after the host must be a path, a query, a fragment or the end,
// which rules out look-alikes such as expo.dev.evil.example and expo.dev@evil.example.
const TRUSTED_LINK = /^https:\/\/(?:[a-z0-9-]+\.)*expo\.dev(?:[/?#]|$)/i;
export const isTrustedLink = (url: string): boolean => TRUSTED_LINK.test(url);

export const dismissKey =(offer: UpdateOffer): string => (offer.kind === "restart" ? "restart" : `download:${offer.version}`);

/**
 * What, if anything, the app should tell the user about. A newer build wins over a ready restart: a restart only brings the
 * screens of the build that is installed, so it cannot reach a newer build. `dismissed` holds the notices the user sent away with "Later".
 */
export function pickUpdate(input: { restartReady: boolean; current: string; release: ReleaseInfo | null; dismissed: readonly string[] }): UpdateOffer | null {
  const { restartReady, current, release, dismissed } = input;
  if (release && isTrustedLink(release.url) && isNewerVersion(release.version, current)) {
    const offer: UpdateOffer = { kind: "download", version: release.version, url: release.url, notes: release.notes };
    if (!dismissed.includes(dismissKey(offer))) return offer;
  }
  if (restartReady && !dismissed.includes("restart")) return { kind: "restart" };
  return null;
}
