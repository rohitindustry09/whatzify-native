/** Words and numbers for a download in progress. */
const MB = 1024 * 1024;

/** A fraction (0 to 1) as a whole percent. Null stays null (nobody knows how far it is), and so does anything that is not a number. */
export function percentOf(fraction: number | null): number | null {
  if (fraction === null || !Number.isFinite(fraction)) return null;
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
}

/** "37 of 75 MB": how much has arrived, when the full size is known. Empty when it is not, so nothing wrong is ever shown. */
export function progressText(fraction: number | null, sizeBytes: number | null): string {
  if (fraction === null || !sizeBytes || sizeBytes <= 0 || !Number.isFinite(fraction)) return "";
  const total = Math.max(1, Math.round(sizeBytes / MB));
  const done = Math.min(total, Math.max(0, Math.round((Math.min(1, Math.max(0, fraction)) * sizeBytes) / MB)));
  return `${Math.max(done, fraction > 0 ? 1 : 0)} of ${total} MB`;
}
