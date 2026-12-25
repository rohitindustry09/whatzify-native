import { MAX_PICTURE_BYTES, bytesOf } from "./copiedPicture";

/** Rules for sending photos chosen from the phone's gallery. Nothing here touches the phone, so it can be tested on its own. */
export const MAX_PHOTOS = 5; // the server allows 8 sends a minute from one phone

/** Tried in this order until the photo fits the server's limit. The first is already sharper than what WhatsApp shows. */
export const PHOTO_TRIES = [{ side: 2048, quality: 0.85 }, { side: 1600, quality: 0.75 }, { side: 1280, quality: 0.6 }] as const;

/** Opens a photo no larger than `side` pixels either way (a smaller one keeps its size) and gives it back as a JPG in base64. */
export type EncodePhoto = (uri: string, size: { side: number; quality: number }) => Promise<string>;

async function prepareOne(uri: string, encode: EncodePhoto): Promise<string | null> {
  try {
    for (const size of PHOTO_TRIES) {
      const base64 = (await encode(uri, size)).replace(/\s+/g, "");
      if (base64 && bytesOf(base64) <= MAX_PICTURE_BYTES) return `data:image/jpeg;base64,${base64}`;
    }
  } catch {
    return null; // not a picture this phone can open: the caller says so
  }
  return null;
}

/** The chosen photos as JPGs that fit, in the order they were chosen. One at a time: several full-size photos in memory at once can crash a phone. */
export async function preparePhotos(uris: string[], encode: EncodePhoto): Promise<{ photos: string[]; problem: string | null }> {
  const chosen = uris.slice(0, MAX_PHOTOS);
  const photos: string[] = [];
  for (const uri of chosen) {
    const ready = await prepareOne(uri, encode);
    if (ready) photos.push(ready);
  }
  const lost = chosen.length - photos.length;
  if (photos.length === 0 && lost > 0) return { photos, problem: lost === 1 ? "This photo could not be opened. Try another one." : "These photos could not be opened. Try other ones." };
  if (lost > 0) return { photos, problem: `${lost} of the ${chosen.length} photos could not be opened and ${lost === 1 ? "is" : "are"} left out.` };
  return { photos, problem: uris.length > MAX_PHOTOS ? `You can send ${MAX_PHOTOS} photos at a time, so the first ${MAX_PHOTOS} are here.` : null };
}

/**
 * Sends the photos one after another, so they arrive in order. The caption goes with the first one. After each photo `onSent` gets the
 * ones still to go; it stops at the first that fails, or when the preview was closed. True when all of them went out.
 */
export async function sendInOrder(
  photos: string[], caption: string, sendOne: (photo: string, caption: string) => Promise<boolean>, onSent: (left: string[]) => void, stopped: () => boolean,
): Promise<boolean> {
  for (const [i, photo] of photos.entries()) {
    if (stopped()) return false;
    if (!(await sendOne(photo, i === 0 ? caption : ""))) return false;
    onSent(photos.slice(i + 1));
  }
  return true;
}

/** True for a file inside the app's own temporary folder. The gallery's photos are never the app's to delete. */
export function isAppCopy(uri: string, cacheUri: string): boolean {
  if (!cacheUri.startsWith("file:///") || uri.length <= cacheUri.length || !uri.startsWith(cacheUri)) return false;
  let path: string;
  try { path = decodeURIComponent(uri); } catch { return false; }
  return !path.split("/").includes("..");
}

/** The heading of the preview. `total` is how many you started with, `left` how many still have to go out. */
export function sheetTitle({ left, total, sending }: { left: number; total: number; sending: boolean }): string {
  if (sending) return total > 1 ? `Sending ${total - left + 1} of ${total}…` : "Sending…";
  if (left < total) return `${left} of ${total} not sent yet`;
  return total > 1 ? `Send ${total} photos` : "Send photo";
}
