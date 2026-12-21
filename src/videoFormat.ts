import { sizeLabel } from "./mediaFormat";

/** The words and rules for a customer's video tile. Pure, so each case can be tested without a phone. */
export type VideoState = "idle" | "loading" | "ready" | "failed";

// A video is bigger than a voice note, so it gets longer than a voice note to start before it is called failed.
export const VIDEO_LOAD_LIMIT_MS = 20_000;

/** The line under "Video" on the tile. */
export function videoLine(state: VideoState, bytes: number): string {
  if (state === "loading") return "Loading the video…";
  if (state === "failed") return "Could not play it. Tap to try again.";
  return ["Video", sizeLabel(bytes)].filter(Boolean).join(" · ");
}

/** What a screen reader says the tile does right now. */
export function videoLabel(state: VideoState): string {
  if (state === "loading") return "Loading the video";
  if (state === "failed") return "The video could not be played. Tap to try again";
  return "Play the video";
}

/** The player's own status, plus whether the wait ran out, as one of the tile's states. A video that loads late is still fine. */
export function videoState(status: "idle" | "loading" | "readyToPlay" | "error", waitedTooLong: boolean): VideoState {
  if (status === "readyToPlay") return "ready";
  if (status === "error" || waitedTooLong) return "failed";
  return "loading";
}
