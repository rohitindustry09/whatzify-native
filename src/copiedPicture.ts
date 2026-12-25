/** Rules for sending a copied picture. Nothing here touches the phone's clipboard, so it can be tested on its own. */
export const MAX_PICTURE_BYTES = 5 * 1024 * 1024; // the server's limit

/** The bare base64 of a "data:image/jpeg;base64,..." address, or null when it is not a JPG or PNG. */
export function base64Of(dataUri: string): string | null {
  const m = /^data:image\/(?:jpe?g|png);base64,/i.exec(dataUri);
  const body = m ? dataUri.slice(m[0].length).replace(/\s+/g, "") : "";
  return body.length > 0 ? body : null;
}

export const bytesOf = (base64: string): number => Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);

/** Tells two copied pictures apart without keeping them: a picture that was sent or closed is not offered again. */
export const markOf = (dataUri: string): string => `${dataUri.length}:${dataUri.slice(-48)}`;

export const TOO_LARGE = "This picture is too large to send. The limit is 5 MB.";
export const UNREADABLE = "The copied picture could not be opened. Copy it again and try once more.";

/** Why this picture cannot be sent, or null when it can. */
export function pictureProblem(dataUri: string): string | null {
  const base64 = base64Of(dataUri);
  if (!base64) return UNREADABLE;
  return bytesOf(base64) > MAX_PICTURE_BYTES ? TOO_LARGE : null;
}
