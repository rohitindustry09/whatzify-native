import type { Tone } from "./pageFormat";

/** Words for the customer profile: the server sends short codes, and these turn them into what a person would say. */
const JOURNEYS: Record<string, string> = { browsing: "Just browsing", comparing: "Comparing options", ready_to_buy: "Ready to buy", cancelled: "Changed their mind" };
const NEEDS: Record<string, string> = { size: "Size", location: "Place", material: "Material", quantity: "Quantity" };
const TOPICS: Record<string, string> = { price: "Price", delivery: "Delivery", stock: "Stock", details: "Product details", payment: "Payment", returns: "Returns" };
const STAGES: Record<string, string> = { requested: "Waiting for an answer", ready: "Answer written, not delivered", answered: "Answered" };
const STAGE_TONES: Record<string, Tone> = { requested: "warn", ready: "info", answered: "ok" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const journeyLabel = (journey: string): string => JOURNEYS[journey] ?? JOURNEYS.browsing;
export const needLabel = (key: string): string => NEEDS[key] ?? capital(key);
export const topicLabel = (topic: string): string => TOPICS[topic] ?? capital(topic);
export const stageLabel = (stage: string): string => STAGES[stage] ?? capital(stage);
export const stageTone = (stage: string): Tone => STAGE_TONES[stage] ?? "plain";

export const fulfillmentTone = (status: string, cancelled: boolean): Tone => (cancelled ? "bad" : status === "fulfilled" ? "ok" : "warn");
export const paymentTone = (status: string): Tone => {
  if (status === "paid") return "ok";
  if (/refund|void/.test(status)) return "bad";
  return status ? "warn" : "plain";
};

export const budgetLabel = (amount: number): string => `Budget up to ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

/** "Customer since 2 Nov 2026", written by hand so it reads the same on every phone. Empty when the date is missing or unreadable. */
export function sinceLabel(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  return `Customer since ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
