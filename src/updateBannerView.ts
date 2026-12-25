import { percentOf, progressText } from "./progressFormat";

/**
 * The words on the download banner, split into parts that each have one place on the screen. The percent is never inside the title:
 * a title that grew from "5%" to "100%" could wrap onto a second line and push the progress bar down in the middle of a download.
 */
export type DownloadView = {
  /** Short enough for a 320 pixel phone beside the percent. */
  title: string;
  /** The full words for a screen reader, which has the room. */
  label: string;
  /** "37%", or empty while nobody knows how far it is. */
  percent: string;
  /** "37 of 75 MB", or empty when the full size is not known. */
  size: string;
  /** What is going on right now, in one short line (20 characters at most beside the size, 28 when it has the line to itself, so nothing is cut off on a 320 pixel phone). */
  note: string;
};

export function downloadView(input: { version: string; fraction: number | null; sizeBytes: number | null; quiet: boolean }): DownloadView {
  const { version, fraction, sizeBytes, quiet } = input;
  const percent = percentOf(fraction);
  const title = `Downloading ${version}`;
  const label = `Downloading version ${version}`;
  if (percent === null) {
    return { title, label, percent: "", size: "", note: quiet ? "Still connecting…" : "Connecting to the server…" };
  }
  return { title, label, percent: `${percent}%`, size: progressText(fraction, sizeBytes), note: quiet ? "Network is slow…" : "Keep the app open." };
}

/** Every byte is here and Android's installer is opening. The bar stays full: the installer covers and pauses the app, so anything still moving would freeze half way and look like a download that never happened. */
export function downloadedView({ version, sizeBytes }: { version: string; sizeBytes: number | null }): DownloadView & { fraction: number } {
  return { title: `Version ${version} downloaded`, label: `Version ${version} downloaded`, percent: "100%", fraction: 1, size: progressText(1, sizeBytes), note: "Opening installer…" };
}
