import type { AutoState, OrderActionResult } from "./api";

/** Words for the Home, WhatsApp and Orders screens, kept apart from the screens so they can be tested. */
export type Tone = "ok" | "warn" | "info" | "bad" | "plain";

const STATUS_LABELS: Record<string, string> = { IDLE: "Not connected", WAITING_QR: "Waiting for QR scan", CONNECTED: "Connected", RECONNECTING: "Reconnecting…" };
export const statusLabel = (status: string): string => STATUS_LABELS[status] ?? "Not connected";

export type Headline = { tone: Tone; title: string; text: string };

/** What the link is doing and what to do about it. Scanning a QR code happens in Shopify admin on a computer, never on the phone. */
export function connectionHeadline(status: string, linked: boolean, phone: string | null): Headline {
  if (status === "CONNECTED") return { tone: "ok", title: "You're live", text: "Customers who message this number get instant AI replies." };
  if (status === "RECONNECTING") return { tone: "warn", title: "Reconnecting…", text: "Restoring your saved WhatsApp link. No new scan is needed." };
  if (status === "WAITING_QR") return { tone: "info", title: "Waiting for a QR scan", text: "Scan the code in Shopify admin on a desktop computer: Whatzify, then WhatsApp connection." };
  if (linked) return { tone: "warn", title: "Disconnected", text: `${phone ? `+${phone} is` : "Your number is"} still linked. Press Reconnect to go live again, no QR scan needed.` };
  return { tone: "plain", title: "Not connected", text: "Link your WhatsApp number in Shopify admin on a desktop computer: Whatzify, then WhatsApp connection." };
}

export const autoTone = (state: AutoState): Tone => (!state ? "plain" : state.status === "SENT" ? "ok" : state.status === "FAILED" ? "bad" : "warn");
export const autoLabel = (label: string, state: AutoState): string => `${label}: ${state ? state.status.toLowerCase() : "not sent"}`;

const PERIOD_NAMES: Record<number, string> = { 1: "24 hours", 2: "2 days", 7: "7 days", 30: "30 days" };
export const periodName = (days: number | null): string => (days === null ? "all time" : PERIOD_NAMES[days] ?? `${days} days`);

/** A date and time for a status line, or "never" when there is none. */
export function shortWhen(iso: string | null): string {
  if (!iso) return "never";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "never" : new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** The line shown after asking the server to send an order message. */
export function orderSendNotice(result: OrderActionResult): string {
  if (result.ok || result.reason === "refused") return result.message;
  switch (result.reason) {
    case "rate_limited": return "Too many messages at once. Wait a minute and try again.";
    case "network": return "Could not confirm that. Check your internet connection and look at the order before sending again.";
    case "unauthorized": return "This phone was signed out. Link it again with a new code.";
    default: return "The server had a problem. Please try again in a moment.";
  }
}

/** The order status tabs and periods, the same as the Shopify Orders page. */
export const ORDER_TABS: { key: string; label: string }[] = [
  { key: "all", label: "All" }, { key: "pending", label: "Pending shipment" }, { key: "shipped", label: "Shipped" }, { key: "confirmed", label: "Customer confirmed" },
  { key: "awaiting", label: "Awaiting reply" }, { key: "changes", label: "Wants changes" }, { key: "unconfirmed", label: "Confirmation not sent" },
  { key: "unpaid", label: "Payment pending" }, { key: "cancelled", label: "Cancelled" },
];
export const ORDER_PERIODS: { days: number | null; label: string }[] = [
  { days: 1, label: "24 hours" }, { days: 2, label: "2 days" }, { days: 7, label: "7 days" }, { days: 30, label: "30 days" }, { days: null, label: "All time" },
];

/** The line shown after saving a setting: the server's own sentence, or why it did not get there. */
export function saveNotice(result: { ok: true; message: string } | { ok: false; reason: string; message?: string }): string {
  if (result.ok || result.reason === "refused") return result.message ?? "That could not be saved.";
  switch (result.reason) {
    case "rate_limited": return "Too many changes at once. Wait a minute and try again.";
    case "network": return "Cannot reach the server. Check your internet connection and try again.";
    case "unauthorized": return "This phone was signed out. Link it again with a new code.";
    default: return "The server had a problem. Please try again in a moment.";
  }
}

const ASK_LABELS: Record<string, string> = { none: "Not asked", queued: "Waiting to send", sent: "Sent", received: "Delivered", read: "Read", failed: "Failed", skipped: "Skipped" };
export const askLabel = (state: string): string => ASK_LABELS[state] ?? "Not asked";
export const askTone = (state: string): Tone => (state === "read" ? "ok" : state === "sent" || state === "received" ? "info" : state === "failed" ? "bad" : state === "queued" ? "warn" : "plain");

/** "5 people · 3 read · 1 failed": only the counts that are not zero. */
export function tallyLine(t: { total: number; read: number; received: number; sent: number; queued: number; failed: number; skipped: number }): string {
  const parts = [`${t.total} ${t.total === 1 ? "person" : "people"}`];
  for (const [count, word] of [[t.read, "read"], [t.received, "delivered"], [t.sent, "sent"], [t.queued, "waiting"], [t.failed, "failed"], [t.skipped, "skipped"]] as const) if (count > 0) parts.push(`${count} ${word}`);
  return parts.join(" · ");
}

/** The line shown when a practice message did not go through as usual. */
export function playgroundNotice(result: { ok: false; reason: string }): string {
  switch (result.reason) {
    case "refused": return "Type a message first.";
    case "rate_limited": return "Too many messages at once. Wait a minute and try again.";
    case "network": return "The assistant took too long, or the connection dropped. The chat shows what was saved.";
    case "unauthorized": return "This phone was signed out. Link it again with a new code.";
    default: return "The server had a problem. Please try again in a moment.";
  }
}
