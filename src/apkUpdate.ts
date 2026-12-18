import type { UpdateStep } from "./appVersion";

/**
 * Downloads the newest APK through the Whatzify server and hands it to Android's installer. Everything that touches the phone
 * (files, the installer) comes in as `io`, so the order of events and every failure can be tested without a phone.
 * Android never installs silently: the last step is always the system's own "Install" screen.
 */
export type ApkIo = {
  /** Download to a file, reporting bytes as they arrive. `total` is -1 when the server did not say. Resolves with the HTTP status. */
  download: (url: string, headers: Record<string, string>, onProgress: (written: number, total: number) => void) => Promise<{ status: number; uri: string }>;
  sizeOf: (uri: string) => Promise<number | null>;
  remove: (uri: string) => Promise<void>;
  install: (uri: string) => Promise<void>;
};

export type DownloadTarget = { url: string; headers: Record<string, string> };

let running = false; // one download at a time: they would share one file

const MIN_APK_BYTES = 1024 * 1024; // anything smaller is an error page or a cut-off file, not an app

const SAYING: Record<number, string> = {
  401: "This phone is no longer linked. Link it again with a new code.",
  404: "No new version is available to download right now.",
  429: "Too many tries. Wait a few minutes and try again.",
  503: "The server is not set up to share the file yet.",
};
const SERVER_DOWN = "The file host did not answer. Try again in a minute.";
const OFFLINE = "Cannot reach the server. Check your connection and try again.";
const INCOMPLETE = "The file did not download completely. Try again.";
const NO_INSTALLER = "Could not open Android's installer. Try again, and allow Whatzify to install apps if Android asks.";

const failed = (version: string, message: string): UpdateStep => ({ phase: "failed", version, message });

/** Hand a downloaded file to Android's installer. Failing here keeps the file, so trying again does not download it twice. */
export async function installDownloaded(input: { version: string; uri: string }, io: Pick<ApkIo, "install">): Promise<UpdateStep> {
  try {
    await io.install(input.uri);
    return { phase: "ready", version: input.version, uri: input.uri };
  } catch {
    return failed(input.version, NO_INSTALLER);
  }
}

/**
 * Download, check and open the installer, reporting each step. Never throws: every failure ends as a `failed` step with a plain sentence.
 * A second call while one is running does nothing. `linked` is asked before the installer opens, so a phone that was unlinked meanwhile
 * throws the file away instead of installing.
 */
export async function downloadAndInstall(input: { target: DownloadTarget; version: string; sizeBytes: number | null; linked?: () => boolean }, io: ApkIo, report: (step: UpdateStep) => void): Promise<void> {
  if (running) return;
  running = true;
  try {
    await downloadOnce(input, io, report);
  } finally {
    running = false;
  }
}

async function downloadOnce(input: { target: DownloadTarget; version: string; sizeBytes: number | null; linked?: () => boolean }, io: ApkIo, report: (step: UpdateStep) => void): Promise<void> {
  const { target, version, sizeBytes } = input;
  report({ phase: "downloading", version, fraction: null });
  const fractionOf = (written: number, total: number): number | null => {
    const whole = total > 0 ? total : sizeBytes ?? 0;
    return whole > 0 ? Math.min(1, written / whole) : null;
  };
  // The phone reports bytes many times a second. The screen only needs a new picture when the whole percent moves forward:
  // at most about a hundred redraws for a whole download, so the bar stays smooth and nothing else on the page is held up.
  let lastPercent = -1;
  const onProgress = (written: number, total: number) => {
    const fraction = fractionOf(written, total);
    if (fraction === null) return; // size unknown: the bar already shows "working"
    const percent = Math.floor(fraction * 100);
    if (percent <= lastPercent) return;
    lastPercent = percent;
    report({ phase: "downloading", version, fraction });
  };

  let result: { status: number; uri: string };
  try {
    result = await io.download(target.url, target.headers, onProgress);
  } catch {
    report(failed(version, OFFLINE));
    return;
  }
  if (result.status !== 200) {
    await io.remove(result.uri).catch(() => undefined);
    report(failed(version, SAYING[result.status] ?? SERVER_DOWN));
    return;
  }

  report({ phase: "preparing", version }); // the last byte is in: the screen says what happens next instead of sitting at 100%
  const size = await io.sizeOf(result.uri).catch(() => null);
  const complete = size !== null && size >= MIN_APK_BYTES && (sizeBytes === null || size === sizeBytes);
  if (!complete) {
    await io.remove(result.uri).catch(() => undefined);
    report(failed(version, INCOMPLETE));
    return;
  }
  if (input.linked && !input.linked()) {
    await io.remove(result.uri).catch(() => undefined);
    return;
  }
  report(await installDownloaded({ version, uri: result.uri }, io));
}
