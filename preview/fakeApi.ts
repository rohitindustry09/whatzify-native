import type {
  Api, AssistantData, AutomationsData, ChatContact, ChatMessage, ChatSummary, HomeData, OrderRow, OrdersData, PlaygroundData, ReviewsData, WhatsappData,
} from "../src/api";
import type { Session } from "../src/session";
import { SAMPLE_VIDEO } from "./sampleVideo";

/** A short sine tone as a playable WAV, so the preview voice message really plays. */
function toneWav(seconds: number): string {
  const rate = 8000;
  const count = rate * seconds;
  const bytes = new Uint8Array(44 + count * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + count * 2, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++) view.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 6000), true);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:audio/wav;base64,${btoa(binary)}`;
}


/** Sample data for the browser preview (`npm run preview`). It looks like a small brass shop, and nothing here reaches a server. */
const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString();
const day = (minutes: number): string => ago(minutes).slice(0, 10); // the server sends the order date as YYYY-MM-DD
const ok = <T,>(value: T): Promise<{ ok: true } & T> => Promise.resolve({ ok: true as const, ...value });

export const fakeSession: Session = { token: "preview", shop: "thebrasstown.myshopify.com", deviceId: "preview", deviceName: "Rohit" };

const CHATS: ChatSummary[] = [
  { waId: "1", name: "Asha Verma", preview: "Can I get the Ganesha idol in 6 inch?", unread: 2, pinned: true, aiMode: "human", status: "open", at: ago(4), tags: ["vip"] },
  { waId: "2", name: "+91 98765 43210", preview: "Yes, send the checkout link please", unread: 1, pinned: false, aiMode: "ai", status: "open", at: ago(26), tags: [] },
  { waId: "3", name: "Meera Iyer", preview: "Thank you! Received the Lakshmi set today.", unread: 0, pinned: false, aiMode: "ai", status: "resolved", at: ago(190), tags: [] },
  { waId: "4", name: "Dev Patel", preview: "Is the brass diya set in stock?", unread: 0, pinned: false, aiMode: "paused", status: "open", at: ago(1500), tags: [] },
  { waId: "5", name: "Kiran Rao", preview: "Order ORD1042 has not arrived", unread: 3, pinned: false, aiMode: "human", status: "open", at: ago(2900), tags: ["delivery"] },
];

const CONTACT: ChatContact = {
  waId: "1", name: "Asha Verma", aiMode: "human", status: "open", archived: false, pinned: true, blocked: false, optedOut: false, tags: ["vip"], notes: "Prefers delivery after 6 pm.",
  reason: "Asked for a custom size", since: ago(9000), phone: "+91 98111 22334", unread: 2,
};

// A drawn sample "photo", so the preview needs no network.
const PHOTO = "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="440" height="440"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8b04a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient></defs><rect width="440" height="440" fill="url(#g)"/><circle cx="220" cy="190" r="86" fill="#f5d48a" opacity=".9"/><rect x="150" y="270" width="140" height="60" rx="14" fill="#f5d48a" opacity=".9"/></svg>');

let hinglishTried = false;
let suggestCalls = 0; // the sample sparkle alternates between a drafted reply and a list of follow-ups

const MESSAGES: ChatMessage[] = [
  { id: "m1", role: "user", body: "Hi, do you have the Brass Lord Ganesha statue?", status: "read", source: "customer", createdAt: ago(60), cards: [] },
  { id: "m2", role: "assistant", body: "Welcome back, Asha! 👋\n\nHere are the details for *Brass Lord Ganesha on Swing*\n\n• *Price:* ₹2,940\n• *Stock:* In stock\n• _Weight:_ 1300 g\n• ~Old price~ ₹3,400\n\n*Product Link:* https://www.thebrasstown.com/products/brass_lord_ganesha", status: "read", source: "ai", createdAt: ago(59), cards: [{ title: "Brass Lord Ganesha on Swing" }] },
  { id: "m3", role: "user", body: "Can I get the Ganesha idol in 6 inch?", status: "read", source: "customer", createdAt: ago(40), cards: [] },
  { id: "m4", role: "note", body: "Custom size request. Ask the workshop if a 6 inch is possible.", status: "sent", source: "agent", createdAt: ago(38), cards: [] },
  { id: "m5", role: "assistant", body: "I am checking this with our team and will come back to you shortly.", status: "delivered", source: "agent", createdAt: ago(30), cards: [] },
  { id: "m6", role: "assistant", body: "Here is the checkout link for your order.", status: "failed", source: "agent", createdAt: ago(20), cards: [], error: "Number not on WhatsApp" },
  { id: "m7", role: "user", body: "Thank you, I will wait.", status: "read", source: "customer", createdAt: ago(4), cards: [] },
  { id: "m8", role: "user", body: "[Customer sent an image] Is this the 6 inch one?", status: "read", source: "customer", createdAt: ago(3), cards: [], media: { id: "x1", kind: "image", mime: "image/jpeg", name: null, size: 184_320, url: PHOTO } },
  { id: "m9", role: "user", body: "[Customer sent a document]", status: "read", source: "customer", createdAt: ago(3), cards: [], media: { id: "x2", kind: "document", mime: "application/pdf", name: "Wedding gift quote.pdf", size: 2_411_724, url: "https://preview.invalid/x.pdf" } },
  { id: "m10", role: "user", body: "[Customer sent a voice message]", status: "read", source: "customer", createdAt: ago(2), cards: [], media: { id: "x3", kind: "audio", mime: "audio/wav", name: null, size: 48_000, url: toneWav(3) } },
  { id: "m12", role: "user", body: "ನಮಸ್ಕಾರ, ಈ ಮೂರ್ತಿಯ ಬೆಲೆ ಎಷ್ಟು?", status: "read", source: "customer", createdAt: ago(1), cards: [] },
  { id: "m13", role: "user", body: "mujhe yeh murti chahiye, kitne ka hai bhai", status: "read", source: "customer", createdAt: ago(1), cards: [] },
  { id: "m10b", role: "user", body: "[Customer sent a voice message]", status: "read", source: "customer", createdAt: ago(2), cards: [], media: { id: "x3b", kind: "audio", mime: "audio/ogg", name: null, size: 21_000, url: "https://preview.invalid/never-loads.ogg" } }, // never loads: shows the loading sweep, then "try again"
  { id: "m11", role: "user", body: "[Customer sent a video]", status: "read", source: "customer", createdAt: ago(2), cards: [], media: { id: "x4", kind: "video", mime: "video/mp4", name: null, size: 0, note: "too_large", url: "" } },
  { id: "m11b", role: "user", body: "[Customer sent a video]", status: "read", source: "customer", createdAt: ago(1), cards: [], media: { id: "x5", kind: "video", mime: "video/mp4", name: null, size: 7_759_462, url: SAMPLE_VIDEO } },
];

const ORDERS: OrderRow[] = [
  { id: "o1", name: "#1042", placed: day(120), customer: "Asha Verma", phone: "+91 98111 22334", email: "asha@example.com", payment: "Paid", fulfillment: "Unfulfilled", items: "Brass Lord Ganesha on Swing", total: "₹2,940", conf: { status: "SENT", detail: "" }, answer: "confirmed", ship: null },
  { id: "o2", name: "#1041", placed: day(900), customer: "Meera Iyer", phone: "+91 90000 11122", email: "meera@example.com", payment: "Paid", fulfillment: "Fulfilled", items: "Brass Lakshmi and Ganesha Statue Set", total: "₹2,699", conf: { status: "SENT", detail: "" }, answer: null, ship: { status: "SENT", detail: "" } },
  { id: "o3", name: "#1040", placed: day(2000), customer: "Dev Patel", phone: "+91 97777 33344", email: "dev@example.com", payment: "Payment pending", fulfillment: "Unfulfilled", items: "Brass Elephant Urli", total: "₹5,399", conf: { status: "FAILED", detail: "Number not on WhatsApp" }, answer: null, ship: null },
  { id: "o4", name: "#1039", placed: day(3000), customer: "Kiran Rao", phone: "+91 96666 55566", email: "kiran@example.com", payment: "Paid", fulfillment: "Fulfilled", items: "Handcrafted Brass Lota", total: "₹3,499", conf: null, answer: null, ship: { status: "QUEUED", detail: "" } },
];
const ORDERS_DATA: OrdersData = {
  q: "", days: 7, status: "all", error: null, orders: ORDERS, total: ORDERS.length, capped: false,
  counts: { all: 4, pending: 2, shipped: 1, confirmed: 1, awaiting: 1, changes: 0, unconfirmed: 1, unpaid: 1, cancelled: 0 },
};

const HOME: HomeData = {
  status: "CONNECTED", phone: "919811122334", open: 12, unread: 6, human: 3, received: 48, aiReplies: 41, agentReplies: 9, carts: 5,
  recent: CHATS.slice(0, 4).map(({ waId, name, preview, unread, aiMode }) => ({ waId, name, preview, unread, aiMode })),
};

const WHATSAPP: WhatsappData = {
  status: "CONNECTED", phone: "919811122334", linked: true, error: null, lastConnectedAt: ago(300), lastInboundAt: ago(4), lastOutboundAt: ago(6), queued: 2, failed: 1, workerDown: false,
  commandPending: false, disconnects: [{ at: ago(1500), code: 428, reason: "Connection closed" }, { at: ago(4000), code: 408, reason: "Timed out" }], lastFailure: { error: "Number not on WhatsApp", at: ago(20) },
};

const ASSISTANT: AssistantData = {
  version: 7, storeName: "The Brasstown", autoResume: false, autoResumeMinutes: 30,
  cfg: { assistantName: "Tara", tone: "Warm and respectful", language: "English and Hindi", welcomeMessage: "Namaste! Welcome to The Brasstown. How can I help you today?", responseLength: "short", instructions: "Greet every customer warmly.\nNever promise a delivery date.", sessionIdleMinutes: 30 },
  versions: [{ id: "v7", version: 7, at: ago(300), name: "Tara" }, { id: "v6", version: 6, at: ago(4000), name: "Tara" }],
};

const AUTOMATIONS: AutomationsData = {
  rules: [
    { kind: "order_confirmation", title: "Order confirmation", when: "Right after an order is placed", vars: ["customer", "order", "total"], enabled: true, template: "Hi {customer}, thank you for order {order}. Total {total}.", defaultTemplate: "Hi {customer}, thank you for your order {order}." },
    { kind: "shipping", title: "Shipping update", when: "When an order is fulfilled", vars: ["customer", "order", "tracking"], enabled: true, template: "Your order {order} is on its way. Tracking: {tracking}.", defaultTemplate: "Your order {order} has shipped." },
    { kind: "review_request", title: "Review request", when: "A few days after delivery", vars: ["customer", "product"], enabled: false, template: "How is your {product}? We would love a review.", defaultTemplate: "How was your order?" },
  ],
  cart: {
    kind: "abandoned_cart", title: "Abandoned cart reminders", when: "Sent when a customer leaves checkout without ordering, up to three times, at the times you choose.",
    vars: ["name", "items", "item_list", "total", "store", "cart_link"], enabled: true,
    template: "🛒 You left something behind!\n\nHi {{name}}, your cart is waiting:\n{{item_list}}\n\nTotal: {{total}}\n{{cart_link}}", defaultTemplate: "🛒 You left something behind!\n\nHi {{name}}, your cart is waiting:\n{{item_list}}\n\nTotal: {{total}}\n{{cart_link}}",
    delays: [30, 1440], fromHour: 9, toHour: 21, limits: { minMinutes: 15, maxMinutes: 10080, maxReminders: 3 },
  },
  audience: { mode: "all", numbersText: "", applyToChat: true },
  chat: { welcome: "Namaste! How can I help?", welcomeDefault: "Hello! How can I help?", detailsTemplate: "Price: {price}\nStock: {stock}", detailsDefault: "Price: {price}" },
  logs: [
    { id: "l1", kind: "order_confirmation", title: "Order confirmation", order: "#1042", to: "+91 98111 22334", status: "SENT", detail: "", at: ago(118) },
    { id: "l2", kind: "order_confirmation", title: "Order confirmation", order: "#1040", to: "+91 97777 33344", status: "FAILED", detail: "Number not on WhatsApp", at: ago(1990) },
    { id: "l3", kind: "shipping", title: "Shipping update", order: "#1041", to: "+91 90000 11122", status: "QUEUED", detail: "", at: ago(30) },
  ],
};

const REVIEWS: ReviewsData = {
  days: 30, error: null, capped: false, storeName: "The Brasstown", connected: true, whatsappReady: true,
  queue: { waiting: 3, next: ago(-120), last: ago(300) },
  cfg: { autoEnabled: true, autoSince: ago(20000), delayDays: 3, sendFromHour: 10, sendToHour: 19, dailyCap: 20, hasReviewLink: true },
  rows: [
    { id: "r1", order: "#1038", customer: "Meera Iyer", phone: "+91 90000 11122", product: "Brass Lakshmi and Ganesha Statue Set", more: 1, deliveredAt: ago(5000), estimated: false, ask: { state: "read", source: "auto", at: ago(1200), asks: 1, detail: "" }, blocked: "" },
    { id: "r2", order: "#1036", customer: "Kiran Rao", phone: "+91 96666 55566", product: "Handcrafted Brass Lota", more: 0, deliveredAt: ago(7000), estimated: true, ask: { state: "failed", source: "auto", at: ago(1000), asks: 1, detail: "Number not on WhatsApp" }, blocked: "" },
    { id: "r3", order: "#1035", customer: "Dev Patel", phone: "+91 97777 33344", product: "Brass Elephant Urli", more: 0, deliveredAt: ago(9000), estimated: false, ask: null, blocked: "" },
  ],
  upcoming: [{ order: "#1041", customer: "Meera Iyer", product: "Brass Lakshmi and Ganesha Statue Set", due: ago(-2000) }],
  batches: [{ batchId: "b1", source: "auto", at: ago(1200), tally: { total: 2, received: 0, read: 1, sent: 0, queued: 0, failed: 1, skipped: 0 }, people: [
    { order: "#1038", customer: "Meera Iyer", phone: "+91 90000 11122", product: "Lakshmi and Ganesha Set", state: "read", at: ago(1200), detail: "" },
    { order: "#1036", customer: "Kiran Rao", phone: "+91 96666 55566", product: "Brass Lota", state: "failed", at: ago(1200), detail: "Number not on WhatsApp" },
  ] }],
};

const PLAYGROUND: PlaygroundData = {
  profiles: [{ id: "new", label: "New customer" }, { id: "repeat", label: "Returning customer" }], profile: { id: "new", name: "New customer" },
  scenarios: ["Do you have a brass diya?", "Where is my order?", "Can I return this?"],
  messages: [
    { id: "p1", role: "user", body: "Do you have a brass diya?", status: "sent", createdAt: ago(3) },
    { id: "p2", role: "assistant", body: "Yes! We have several brass diyas. The Brass Lakshmi Diya is ₹1,299 and in stock. Would you like the link?", status: "sent", createdAt: ago(2) },
  ],
  lastIntent: "product_question", lastSource: "ai", memory: "Asked about a brass diya.", cart: [{ title: "Brass Lakshmi Diya", variantTitle: "Small", qty: 1, price: "1299", currency: "INR", url: "https://example.com" }],
};

export const fakeApi: Api = {
  pair: async () => ({ ok: true, token: "preview", shop: fakeSession.shop, deviceId: "preview", deviceName: "Rohit" }),
  ping: async () => ({ ok: true, shop: fakeSession.shop, deviceName: "Rohit" }),
  release: async () => ({ ok: true, release: { android: { version: "9.9.9", notes: "Sample update notes: faster chats and a new look.", sizeBytes: 78506713 }, ios: null } }),
  mediaUrl: (path) => path,
  downloadTarget: () => ({ url: "https://preview.invalid/api/m/app-download", headers: { Authorization: "Bearer preview" } }),
  unlink: async () => ({ ok: true }),
  chats: (_t, filter) => { const chats = filter === "unread" ? CHATS.filter((c) => c.unread > 0) : CHATS; return ok({ filter, q: "", total: chats.length, totalUnread: 6, chats }); },
  chat: async () => ({ ok: true, contact: CONTACT, messages: MESSAGES }),
  shopper: async () => ({
    ok: true,
    profile: {
      contact: { waId: CONTACT.waId, name: CONTACT.name, phone: CONTACT.phone, since: "2026-11-02T00:00:00.000Z", status: "open", tags: ["vip", "gift"] },
      interest: { journey: "comparing", interests: ["ganesha idol", "brass diya"], budgetMax: 3000, notInterestedIn: ["lota"], mood: ["says the price is high"], frustrations: 0 },
      needs: [{ key: "size", value: "6 inch", status: "confirmed" }, { key: "location", value: "Hyderabad", status: "confirmed" }],
      questions: [{ topic: "delivery", stage: "requested" }, { topic: "price", stage: "answered" }],
      cart: { lines: [{ title: "Brass Lord Ganesha on Swing", variant: "", qty: 1, price: "2940", currency: "INR" }, { title: "Brass Diya Set", variant: "Large", qty: 2, price: "999", currency: "INR" }], total: "4938 INR" },
      orders: { status: "ok", orders: [{ number: "#1042", placed: "2026-12-10", fulfillment: "fulfilled", payment: "paid", cancelled: false, items: ["Brass Lakshmi Statue x1"], total: "2699 INR", tracking: "AB123456789IN" }, { number: "#1031", placed: "2026-11-18", fulfillment: "unfulfilled", payment: "pending", cancelled: false, items: ["Brass Urli x1", "Brass Lota x2"], total: "8897 INR", tracking: "" }] },
    },
  }),
  pulse: async () => ({ ok: true, marker: "1" }),
  act: async () => ({ ok: true }),
  suggest: async () => {
    await new Promise((resolve) => setTimeout(resolve, 900)); // long enough to see "Thinking of a reply…"
    suggestCalls += 1;
    if (suggestCalls % 2 === 1) return { ok: true, kind: "reply", text: "Yes, the Brass Lord Ganesha on Swing is in stock (1 left) at ₹2,940. 😊 Shall I send you a secure checkout link?" };
    return { ok: true, kind: "options", options: [
      { label: "Ask if they need anything else", text: "Is there anything else I can help you with? 😊" },
      { label: "Offer the checkout link", text: "Would you like me to create a secure checkout link for you? 🛒" },
    ] };
  },
  translate: async (_token, text) => {
    await new Promise((resolve) => setTimeout(resolve, 700)); // long enough to see the spinner
    if (text.startsWith("mujhe") && !hinglishTried) { hinglishTried = true; return { ok: false, reason: "unavailable" }; } // first try fails, to show the retry
    if (text.startsWith("ನಮಸ್ಕಾರ")) return { ok: true, text: "Hello, how much is this idol?", from: "kn" };
    if (text.startsWith("mujhe")) return { ok: true, text: "I want this idol, how much is it, brother?", from: "hi" };
    return { ok: true, text, from: "en" };
  },
  home: () => ok(HOME),
  whatsapp: () => ok(WHATSAPP),
  whatsappCommand: async () => ({ ok: true }),
  orders: (_t, q) => ok({ ...ORDERS_DATA, status: q.status, days: q.days }),
  orderAction: async () => ({ ok: true, message: "Message queued." }),
  assistant: () => ok(ASSISTANT),
  assistantSave: async () => ({ ok: true, message: "Saved." }),
  automations: () => ok(AUTOMATIONS),
  automationsAction: async () => ({ ok: true, message: "Saved." }),
  playground: () => ok(PLAYGROUND),
  playgroundAct: async () => ({ ok: true }),
  reviews: (_t, days) => ok({ ...REVIEWS, days }),
  reviewsStop: async () => ({ ok: true, message: "Stopped." }),
  push: async () => ({ ok: true, enabled: false }),
  pushSet: async (_t, token) => ({ ok: true, enabled: token !== null }),
};

/** An in-memory stand-in for the phone's secure storage. */
export const fakeStorage = (() => {
  const data = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => data.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => { data.set(key, value); },
    deleteItemAsync: async (key: string) => { data.delete(key); },
  };
})();
