/** Wording for a customer's photo or file. The Shopify chat page uses the same rules, so a chat reads the same in both places. */

// The server writes this before whatever the customer typed, so the team and the assistant can tell it was media.
const PLACEHOLDER = /^\[Customer sent [^\]]+\]\s*/;

/** What the customer typed with the file, without the placeholder. Empty when they sent only the file. */
export const captionOf = (body: string): string => body.replace(PLACEHOLDER, "").trim();

export function sizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Files that run as programs or scripts. A customer's file is never handed to the phone to open if it is one of these.
const RISKY_ENDINGS = new Set(["apk", "xapk", "aab", "exe", "msi", "bat", "cmd", "com", "scr", "dll", "jar", "js", "jse", "vbs", "vbe", "ps1", "sh", "lnk", "reg", "hta", "wsf"]);

/** True when the file name ends like a program or script. Only the last ending counts, so "invoice.pdf.exe" is blocked. */
export function isRiskyFile(name: string | null | undefined): boolean {
  const last = (name ?? "").trim().toLowerCase().split(".").pop() ?? "";
  return RISKY_ENDINGS.has(last) && (name ?? "").includes(".");
}

const KIND_LABEL: Record<string, string> = { image: "Photo", video: "Video", audio: "Voice message", document: "File" };
export const kindLabel = (kind: string): string => KIND_LABEL[kind] ?? "File";

export const noteText = (note: "too_large" | "failed"): string =>
  note === "too_large" ? "Too large to save (over 25 MB). Ask the customer to send it another way." : "Could not be saved from WhatsApp. Ask the customer to send it again.";
