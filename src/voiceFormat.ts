/** Time and progress for the voice-note player. Pure, so every edge can be tested without a phone. */

const finite = (n: number): boolean => Number.isFinite(n);

/** Seconds as "m:ss" (or "h:mm:ss" past an hour). Anything that is not a sensible time reads as 0:00. */
export function clock(seconds: number): string {
  const total = finite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** How far through the voice note it is, 0 to 1. With no known length there is nothing to show, so 0. */
export function playedFraction(current: number, duration: number): number {
  if (!finite(duration) || duration <= 0 || !finite(current)) return 0;
  return Math.min(1, Math.max(0, current / duration));
}

/** Where along the bar a tap landed, 0 to 1, kept inside the bar. */
export function fractionFromTap(x: number, width: number): number {
  if (!finite(x) || !finite(width) || width <= 0) return 0;
  return Math.min(1, Math.max(0, x / width));
}

/**
 * How many seconds the drawn bar may be away from the audio before it is put right. The player reports its position only every quarter
 * second and always a little late, so anything smaller than this is just that lag, and "correcting" it would make the bar stutter.
 */
export const DRIFT_SECONDS = 0.8;

export type Glide =
  | { kind: "run"; from: number; ms: number } // start at `from` and move evenly to the end over `ms`
  | { kind: "set"; to: number } // sit exactly here
  | { kind: "keep" }; // the bar that is already running is right

/**
 * What the progress bar should do for the latest news from the player. While playing it runs evenly to the end of the clip instead of
 * stepping at each update, and it is only corrected when it has drifted or was moved by a tap (a seek).
 */
export function glidePlan(input: { current: number; duration: number; playing: boolean; shown: number; running: boolean }): Glide {
  const actual = playedFraction(input.current, input.duration);
  if (!input.playing || actual >= 1 || !(input.duration > 0) || !finite(input.duration)) return { kind: "set", to: actual };
  if (input.running && Math.abs(input.shown - actual) * input.duration <= DRIFT_SECONDS) return { kind: "keep" };
  return { kind: "run", from: actual, ms: Math.round((input.duration - input.current) * 1000) };
}

/** "0:05 / 0:23" when the length is known, otherwise just "0:05". */
export function timeText(current: number, duration: number): string {
  return finite(duration) && duration > 0 ? `${clock(current)} / ${clock(duration)}` : clock(current);
}
