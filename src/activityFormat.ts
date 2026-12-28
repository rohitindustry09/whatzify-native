import type { Tone } from "./pageFormat";

/** The tabs of the Activity list, in the order they are shown. The keys are what the server filters by. */
export const ACTIVITY_FILTERS: readonly { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "order_confirmation", label: "Orders" },
  { key: "order_shipped", label: "Shipping" },
  { key: "abandoned_cart", label: "Cart reminders" },
  { key: "review", label: "Reviews" },
  { key: "failed", label: "Failed" },
];

const TICKS = new Set(["Delivered", "Read"]); // what the server writes for a message that reached the phone or was opened

export type ActivityStatus = { label: string; tone: Tone; note: string };

/** A row's status in plain words, with why it was sent or why not. A "Delivered" or "Read" note becomes the label, so it is not shown twice. */
export function activityStatus(status: string, detail: string, why = ""): ActivityStatus {
  if (status === "SENT") return TICKS.has(detail) ? { label: detail, tone: "ok", note: why } : { label: "Sent", tone: "ok", note: detail || why };
  if (status === "QUEUED") return { label: "Waiting", tone: "warn", note: detail };
  if (status === "FAILED") return { label: "Failed", tone: "bad", note: detail };
  if (status === "SKIPPED") return { label: "Not sent", tone: "plain", note: detail || "No reason was recorded." };
  const word = status.trim().toLowerCase();
  return { label: word ? word[0]!.toUpperCase() + word.slice(1) : "Unknown", tone: "warn", note: detail };
}

/** A card opens its chat only when it has a real WhatsApp number (digits only, as the chat list uses). */
export const canOpenChat = (to: string): boolean => /^\d{6,15}$/.test(to);

const EMPTY: Record<string, string> = {
  order_confirmation: "No order confirmations sent yet.",
  order_shipped: "No shipping updates sent yet.",
  abandoned_cart: "No cart reminders sent yet.",
  review: "No review requests sent yet.",
  failed: "Nothing has failed.",
};
type Rows = { items: { id: string; at: string }[]; next: string | null };

/**
 * A fresh newest page, with the older rows the list had already loaded kept below it, so refreshing never drops you out of a long list.
 * When there is nothing older to keep, or the fresh page is the whole list, the fresh page is used as it is.
 */
export function mergeActivity<T extends Rows>(fresh: T, cached: Rows | null): T {
  const oldest = fresh.items[fresh.items.length - 1];
  if (cached === null || oldest === undefined || fresh.next === null) return fresh;
  const seen = new Set(fresh.items.map((i) => i.id));
  const tail = cached.items.filter((i) => !seen.has(i.id) && i.at <= oldest.at); // ISO times in one zone sort as text
  return tail.length === 0 ? fresh : { ...fresh, items: [...fresh.items, ...tail], next: cached.next };
}

export const activityEmpty = (kind: string): string => EMPTY[kind] ?? "Nothing sent yet.";
