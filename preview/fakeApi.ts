import type {
  Api, AssistantData, AutomationLog, AutomationsData, ChatContact, ChatMessage, ChatSummary, HomeData, OrderRow, OrdersData, PlaygroundData, ReviewsData, WhatsappData,
} from "../src/api";
import type { ChatCall } from "../src/calls";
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
  { waId: "1", name: "Asha Verma", preview: "Can I get the Ganesha idol in 6 inch?", unread: 2, pinned: true, aiMode: "human", status: "open", at: ago(4), tags: ["vip"], phone: "919811122334" },
  { waId: "2", name: "+919876543210", preview: "Yes, send the checkout link please", unread: 1, pinned: false, aiMode: "ai", status: "open", at: ago(26), tags: [], phone: "919876543210" },
  { waId: "3", name: "Meera Iyer", preview: "Thank you! Received the Lakshmi set today.", unread: 0, pinned: false, aiMode: "ai", status: "resolved", at: ago(190), tags: [], phone: "" },
  { waId: "4", name: "Dev Patel", preview: "Is the brass diya set in stock?", unread: 0, pinned: false, aiMode: "paused", status: "open", at: ago(1500), tags: [], phone: "919777733344" },
  { waId: "5", name: "Kiran Rao", preview: "Order ORD1042 has not arrived", unread: 3, pinned: false, aiMode: "human", status: "open", at: ago(2900), tags: ["delivery"], phone: "447700900123" },
];

// More chats than fit on a screen, so the list can be scrolled and its position kept; the ones from the last hours are "today".
for (let i = 0; i < 230; i++) {
  CHATS.push({ waId: `10${i}`, name: `Customer ${i + 1}`, preview: i % 3 === 0 ? "Is this in stock?" : "Thank you!", unread: 0, pinned: false, aiMode: "ai", status: "open", at: ago(240 + i * 150), tags: [], phone: `9198000${String(10000 + i).slice(-5)}` });
}

const ACTIVITY_KINDS = [["order_confirmation", "Order confirmation"], ["order_shipped", "Shipping update"], ["abandoned_cart", "Abandoned cart reminders"], ["review", "Review request"]] as const;
/** About a week of sent messages, newest first, of every kind and status, so the Activity tabs and paging have something to show. */
const ACTIVITY: AutomationLog[] = Array.from({ length: 95 }, (_, i) => {
  const [kind, title] = ACTIVITY_KINDS[i % 4]!;
  const status = i % 11 === 4 ? "FAILED" : i % 13 === 6 ? "SKIPPED" : i % 7 === 2 ? "QUEUED" : "SENT";
  const detail = status === "FAILED" ? "Number not on WhatsApp" : status === "SENT" && kind === "review" ? (i % 3 === 0 ? "Read" : "Delivered") : status === "SKIPPED" ? "The order is already paid, so it needs no confirmation." : "";
  const why = kind === "review" ? "The order was delivered." : kind === "order_shipped" ? "The order was shipped." : kind === "abandoned_cart" ? "The customer left the checkout and has not ordered since." : "The order came in and was not paid yet.";
  return { id: kind === "review" ? `review:${i}` : `log${i}`, kind, title, order: kind === "abandoned_cart" ? `Reminder ${1 + (i % 3)}` : `#${1090 - i}`, to: `9198000${String(10000 + i).slice(-5)}`, status, detail, why, at: ago(15 + i * 140) };
});
const ACTIVITY_PAGE = 30;

const CONTACT: ChatContact = {
  waId: "1", name: "Asha Verma", aiMode: "human", status: "open", archived: false, pinned: true, blocked: false, optedOut: false, tags: ["vip"], notes: "Prefers delivery after 6 pm.",
  reason: "Asked for a custom size", since: ago(9000), phone: "+91 98111 22334", unread: 2,
};

// A drawn sample "photo", so the preview needs no network.
const PHOTO = "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="440" height="440"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8b04a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient></defs><rect width="440" height="440" fill="url(#g)"/><circle cx="220" cy="190" r="86" fill="#f5d48a" opacity=".9"/><rect x="150" y="270" width="140" height="60" rx="14" fill="#f5d48a" opacity=".9"/></svg>');

const ENGLISH_OF: [string, string, string][] = [ // a few real pairs, so the whole-chat button has something to show
  ["ನಮಸ್ಕಾರ", "Hello, how much is this idol?", "kn"],
  ["mujhe", "I want this idol, how much is it, brother?", "hi"],
  ["நான் ஆர்டர்", "I placed an order, but it has not arrived yet. When will it come?", "ta"],
  ["உங்கள் ஆர்டர்", "Your order has been shipped. 📦 It will reach you in 3 to 5 days.", "ta"],
  ["தயவுசெய்து", "Please tell me your order ID and full name.", "ta"],
];
let hinglishTried = false;
let ideaRounds = 0; // the sample ideas change on every refresh, and every fourth try fails
const SAMPLE_IDEAS = {
  order: [
    { style: "Warm and clear", text: "🙏 *Thank you, {{name}}!*\n\nYour order *{{order}}* is with us.\n\n{{item_list}}\n\n*Total:* {{total}} ({{payment}})\n\n📍 {{ship_name}}\n{{address}}\n\nReply *YES* if all is right, or *NO* to change something." },
    { style: "Short", text: "Hi {{name}}, order *{{order}}* received ✅\n\n{{item_list}}\nTotal {{total}}\n\n{{address}}\n\n*YES* to confirm, *NO* to correct it." },
    { style: "Step by step", text: "Hello {{name}} 😊\n\n1️⃣ We have your order *{{order}}*\n2️⃣ Please check it: {{items}}, {{total}}\n3️⃣ Delivery to: {{address}}\n\nReply *YES* to confirm or *NO* to change it. Your tracking comes here next." },
  ],
  cart: [
    { style: "Gentle nudge", text: "Hi {{customer_name}} 😊\n\nYour *{{product_name}}* is still in your cart.\n\n{{product_image}}\n\nFinish here:\n{{checkout_link}}\n\n_Reply STOP to stop these messages._" },
    { style: "Helpful", text: "Hello {{customer_name}}, any question about *{{product_name}}*?\n\n{{product_image}}\n\nAsk me here, or carry on:\n{{checkout_link}}\n\n_Reply STOP to stop these messages._" },
    { style: "One line", text: "{{product_image}}\n\n*{{product_name}}* is one tap away:\n{{checkout_link}}\n\n_Reply STOP to stop these messages._" },
  ],
  welcome: [
    { style: "Short and warm", text: "Namaste {{name}}! 🙏 Welcome to *{{store}}*. What can I find for you today?" },
    { style: "Guide", text: "Hi {{name}} 👋 This is *{{store}}*.\n\nI can help with:\n• Products and prices\n• Your order\n\nWhat would you like?" },
    { style: "Friendly", text: "Hello {{name}}! 😊 Lovely to see you at *{{store}}*.\n\n{{ai}}" },
  ],
};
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
  { id: "m12a", role: "user", body: "நான் ஆர்டர் போட்டிருந்தேன், இதுவரை வரவில்லை. எப்போது வரும்?", status: "read", source: "customer", createdAt: ago(1), cards: [] },
  { id: "m12b", role: "assistant", body: "உங்கள் ஆர்டர் அனுப்பப்பட்டுள்ளது. 📦 3 முதல் 5 நாட்களில் வந்து சேரும்.", status: "delivered", source: "ai", createdAt: ago(1), cards: [] },
  { id: "m12c", role: "agent", body: "தயவுசெய்து உங்கள் ஆர்டர் ஐடி மற்றும் முழுப் பெயரைக் கூறுங்கள்.", status: "sent", source: "agent", createdAt: ago(1), cards: [] },
  { id: "m13", role: "user", body: "mujhe yeh murti chahiye, kitne ka hai bhai", status: "read", source: "customer", createdAt: ago(1), cards: [] },
  { id: "m10b", role: "user", body: "[Customer sent a voice message]", status: "read", source: "customer", createdAt: ago(2), cards: [], media: { id: "x3b", kind: "audio", mime: "audio/ogg", name: null, size: 21_000, url: "https://preview.invalid/never-loads.ogg" } }, // never loads: shows the loading sweep, then "try again"
  { id: "m11", role: "user", body: "[Customer sent a video]", status: "read", source: "customer", createdAt: ago(2), cards: [], media: { id: "x4", kind: "video", mime: "video/mp4", name: null, size: 0, note: "too_large", url: "" } },
  { id: "m11b", role: "user", body: "[Customer sent a video]", status: "read", source: "customer", createdAt: ago(1), cards: [], media: { id: "x5", kind: "video", mime: "video/mp4", name: null, size: 7_759_462, url: SAMPLE_VIDEO } },
];

const CALLS: ChatCall[] = [ // oldest first, as the server sends them
  { id: "c1", incoming: true, video: false, missed: false, title: "Incoming voice call", detail: "2 min 14 s", at: ago(60 * 24 * 21) },
  { id: "c2", incoming: true, video: false, missed: true, title: "Missed voice call", detail: "Not answered", at: ago(0.9) },
  { id: "c3", incoming: false, video: false, missed: false, title: "Outgoing voice call", detail: "No answer", at: ago(0.6) },
  { id: "c4", incoming: false, video: false, missed: false, title: "Outgoing voice call", detail: "45 s", at: ago(0.4) },
  { id: "c5", incoming: true, video: true, missed: true, title: "Missed video call", detail: "Not answered", at: ago(0.2) },
];

const ORDERS: OrderRow[] = [
  { id: "o1", name: "#1042", placed: day(120), customer: "Asha Verma", phone: "+91 98111 22334", email: "asha@example.com", payment: "Paid", fulfillment: "unfulfilled", note: "", why: { status: "It has not shipped yet.", confirmation: "Sent 28 Dec. The order came in and was not paid yet.", shipping: "Not sent yet. The order has not shipped.", review: "Not asked yet. It has not been delivered." }, items: "Brass Lord Ganesha on Swing", total: "₹2,940", conf: { status: "SENT", detail: "" }, answer: "confirmed", ship: null },
  { id: "o2", name: "#1041", placed: day(900), customer: "Meera Iyer", phone: "+91 90000 11122", email: "meera@example.com", payment: "Paid", fulfillment: "delivered", note: "", why: { status: "The courier reported it delivered on 26 Dec.", confirmation: "Not sent. The order is already paid, so it needs no confirmation.", shipping: "Sent 24 Dec. The order was shipped.", review: "Will be asked on 2 Jan, 7 days after delivery." }, items: "Brass Lakshmi and Ganesha Statue Set", total: "₹2,699", conf: { status: "SENT", detail: "" }, answer: null, ship: { status: "SENT", detail: "" } },
  { id: "o3", name: "#1040", placed: day(2000), customer: "Dev Patel", phone: "+91 97777 33344", email: "dev@example.com", payment: "Payment pending", fulfillment: "returned", note: "This shipment has been Returned", why: { status: "The courier's note says the parcel was returned to you.", confirmation: "Failed. This number is not on WhatsApp.", shipping: "Not sent. The note on this order says the parcel was returned.", review: "Not asked. The courier's note says the parcel was returned to you." }, items: "Brass Elephant Urli", total: "₹5,399", conf: { status: "FAILED", detail: "Number not on WhatsApp" }, answer: null, ship: null },
  { id: "o4", name: "#1039", placed: day(3000), customer: "Kiran Rao", phone: "+91 96666 55566", email: "kiran@example.com", payment: "Paid", fulfillment: "coming back", note: "In Transit For Return", why: { status: "From the note: Customer refused the parcel.", confirmation: "Not sent. This automation is switched off.", shipping: "Waiting to go out. If it stays here, check the WhatsApp connection.", review: "Not asked. From the note: Customer refused the parcel." }, items: "Handcrafted Brass Lota", total: "₹3,499", conf: null, answer: null, ship: { status: "QUEUED", detail: "" } },
];
const ORDERS_DATA: OrdersData = { asOf: null,
  q: "", days: 7, status: "all", error: null, orders: ORDERS, total: ORDERS.length, capped: false,
  counts: { all: 4, pending: 1, shipped: 0, delivered: 1, returned: 2, attention: 0, confirmed: 1, awaiting: 1, changes: 0, unconfirmed: 1, unpaid: 1, cancelled: 0 },
};

const HOME: HomeData = {
  status: "CONNECTED", phone: "919811122334", open: 12, unread: 6, human: 3, received: 48, aiReplies: 41, agentReplies: 9, carts: 5,
  recent: CHATS.slice(0, 4).map(({ waId, name, preview, unread, aiMode }) => ({ waId, name, preview, unread, aiMode })),
};

const WHATSAPP: WhatsappData = {
  status: "CONNECTED", phone: "919811122334", linked: true, error: null, lastConnectedAt: ago(300), lastInboundAt: ago(4), lastOutboundAt: ago(6), queued: 2, failed: 1, workerDown: false,
  commandPending: false, disconnects: [{ at: ago(1500), code: 428, reason: "Connection closed" }, { at: ago(4000), code: 408, reason: "Timed out" }], lastFailure: { error: "Number not on WhatsApp", at: ago(20) },
};

let assistant: AssistantData = {
  version: 7, storeName: "The Brasstown", autoResume: false, autoResumeMinutes: 30, resumeExcept: [{ waId: "4", name: "Dev Patel", phone: "919777733344" }],
  cfg: { assistantName: "Tara", tone: "Warm and respectful", language: "English and Hindi", welcomeMessage: "Namaste! Welcome to The Brasstown. How can I help you today?", responseLength: "short", instructions: "Greet every customer warmly.\nNever promise a delivery date.", sessionIdleMinutes: 30 },
  versions: [{ id: "v7", version: 7, at: ago(300), name: "Tara" }, { id: "v6", version: 6, at: ago(4000), name: "Tara" }],
};

const AUTOMATIONS: AutomationsData = {
  samples: {
    order: { store: "The Brasstown", item_list: "• Brass Lord Ganesha on Swing × 1\n• Brass Havan Kund · 6 Inch × 1", items: "Brass Lord Ganesha on Swing, Brass Havan Kund (6 Inch)", total: "₹7,919" },
    cart: { product_name: "Brass Lord Ganesha on Swing + 1 more", total: "₹7,919" }, welcome: {}, details: {},
  },
  rules: [
    { kind: "order_confirmation", title: "Order confirmation", when: "Sent when a customer places an order.", vars: ["name", "order", "item_list", "total", "payment", "store", "address"], enabled: true, template: "🎉 *Order confirmed!*\n\nHi {{name}}, thank you for your order *{{order}}* at {{store}}.\n\n{{item_list}}\n\n*Total:* {{total}} ({{payment}})\n\n{{ship_name}}\n{{address}}\n\nReply *YES* to confirm or *NO* to change it.", defaultTemplate: "Hi {{name}}, order {{order}} confirmed. Reply *YES* or *NO*." },
    { kind: "order_shipped", title: "Shipping update", when: "Sent when an order is fulfilled / shipped.", vars: ["name", "order", "tracking"], enabled: true, template: "📦 Good news {{name}}! Order *{{order}}* is on its way.\n\n{{tracking}}", defaultTemplate: "Order {{order}} shipped. {{tracking}}" },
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
    { id: "l1", kind: "order_confirmation", title: "Order confirmation", order: "#1042", to: "+91 98111 22334", status: "SENT", detail: "", why: "The order came in and was not paid yet.", at: ago(118) },
    { id: "l2", kind: "order_confirmation", title: "Order confirmation", order: "#1040", to: "+91 97777 33344", status: "FAILED", detail: "Number not on WhatsApp", why: "", at: ago(1990) },
    { id: "l3", kind: "shipping", title: "Shipping update", order: "#1041", to: "+91 90000 11122", status: "QUEUED", detail: "", why: "", at: ago(30) },
  ],
};

const REVIEWS: ReviewsData = { asOf: null,
  days: 30, error: null, capped: false, storeName: "The Brasstown", connected: true, whatsappReady: true,
  queue: { waiting: 3, next: ago(-120), last: ago(300) },
  cfg: { autoEnabled: true, autoSince: ago(20000), delayDays: 3, sendFromHour: 10, sendToHour: 19, dailyCap: 20, hasReviewLink: true },
  rows: [
    { id: "r1", order: "#1038", customer: "Meera Iyer", phone: "+91 90000 11122", product: "Brass Lakshmi and Ganesha Statue Set", more: 1, deliveredAt: ago(5000), estimated: false, ask: { state: "read", source: "auto", at: ago(1200), asks: 1, detail: "" }, blocked: "" },
    { id: "r2", order: "#1036", customer: "Kiran Rao", phone: "+91 96666 55566", product: "Handcrafted Brass Lota", more: 0, deliveredAt: ago(7000), estimated: true, ask: { state: "failed", source: "auto", at: ago(1000), asks: 1, detail: "Number not on WhatsApp" }, blocked: "" },
    { id: "r3", order: "#1035", customer: "Dev Patel", phone: "+91 97777 33344", product: "Brass Elephant Urli", more: 0, deliveredAt: ago(9000), estimated: false, ask: null, blocked: "" },
    { id: "r4", order: "#1034", customer: "Asha Verma", phone: "+91 98111 22334", product: "Brass Diya Set", more: 0, deliveredAt: ago(10000), estimated: false, ask: { state: "received", source: "auto", at: ago(1500), asks: 1, detail: "" }, blocked: "" },
    { id: "r5", order: "#1033", customer: "Rhea Shah", phone: "+91 98222 11100", product: "Brass Hanuman Statue", more: 0, deliveredAt: ago(11000), estimated: false, ask: { state: "received", source: "manual", at: ago(2500), asks: 2, detail: "" }, blocked: "" },
    { id: "r6", order: "#1032", customer: "Tom Mathew", phone: "+91 98333 44455", product: "Brass Bell", more: 2, deliveredAt: ago(12000), estimated: false, ask: { state: "sent", source: "auto", at: ago(300), asks: 1, detail: "" }, blocked: "" },
    { id: "r7", order: "#1031", customer: "Neha Gupta", phone: "+91 98444 55566", product: "Brass Kalash", more: 0, deliveredAt: ago(13000), estimated: false, ask: { state: "queued", source: "auto", at: ago(10), asks: 1, detail: "" }, blocked: "" },
    { id: "r8", order: "#1030", customer: "Sam Roy", phone: "+91 98555 66677", product: "Brass Plate", more: 0, deliveredAt: ago(14000), estimated: true, ask: { state: "skipped", source: "auto", at: ago(100), asks: 1, detail: "" }, blocked: "" },
    { id: "r9", order: "#1029", customer: "Isha Nair", phone: "+91 98666 77788", product: "Brass Ganesha Idol", more: 0, deliveredAt: ago(15000), estimated: false, ask: null, blocked: "" },
  ],
  leftOut: [
    { id: "x1", order: "#1040", customer: "Dev Patel", product: "Brass Elephant Urli", status: "returned", reason: "The courier's note says the parcel was returned to you." },
    { id: "x2", order: "#1037", customer: "Rhea Shah", product: "Brass Bell", status: "refund started", reason: "From the note: Refund promised, item was damaged." },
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
  chats: (_t, filter, query, limit = 100) => {
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const chats = filter === "unread" ? CHATS.filter((c) => c.unread > 0) : filter === "today" ? CHATS.filter((c) => new Date(c.at ?? 0) >= midnight) : CHATS;
    const words = query.trim().toLowerCase();
    const found = words ? chats.filter((c) => `${c.name} ${c.phone} ${c.preview}`.toLowerCase().includes(words.replace(/^\+/, ""))) : chats;
    return ok({ filter, q: query, total: found.length, totalUnread: 6, chats: found.slice(0, limit) });
  },
  chat: async () => ({ ok: true, contact: CONTACT, messages: MESSAGES, calls: CALLS }),
  shopper: async () => ({
    ok: true,
    profile: {
      contact: { waId: CONTACT.waId, name: CONTACT.name, phone: CONTACT.phone, since: "2026-11-02T00:00:00.000Z", status: "open", tags: ["vip", "gift"] },
      interest: { journey: "comparing", interests: ["ganesha idol", "brass diya"], budgetMax: 3000, notInterestedIn: ["lota"], mood: ["says the price is high"], frustrations: 0 },
      needs: [{ key: "size", value: "6 inch", status: "confirmed" }, { key: "location", value: "Hyderabad", status: "confirmed" }],
      questions: [{ topic: "delivery", stage: "requested" }, { topic: "price", stage: "answered" }],
      cart: { lines: [{ title: "Brass Lord Ganesha on Swing", variant: "", qty: 1, price: "2940", currency: "INR" }, { title: "Brass Diya Set", variant: "Large", qty: 2, price: "999", currency: "INR" }], total: "4938 INR" },
      orders: { status: "ok", orders: [{ number: "#1042", placed: "2026-12-10", fulfillment: "coming back", payment: "paid", cancelled: false, items: ["Brass Lakshmi Statue x1"], total: "2699 INR", tracking: "AB123456789IN" }, { number: "#1031", placed: "2026-11-18", fulfillment: "unfulfilled", payment: "pending", cancelled: false, items: ["Brass Urli x1", "Brass Lota x2"], total: "8897 INR", tracking: "" }] },
    },
  }),
  pulse: async () => ({ ok: true, marker: "1" }),
  act: async () => ({ ok: true }),
  sendPicture: async (_token, _waId, picture) => { // about as long as a real upload; the caption "fail" shows what a refused picture looks like
    await new Promise((done) => setTimeout(done, 900));
    return picture.caption === "fail" ? { ok: false, reason: "refused", message: "WhatsApp is not connected. Link your phone with the QR code to send pictures." } : { ok: true };
  },
  templateIdeas: async (_token, { kind }) => {
    await new Promise((r) => setTimeout(r, 1500));
    ideaRounds += 1;
    if (ideaRounds % 4 === 0) return { ok: false, reason: "unavailable" };
    return { ok: true, ideas: SAMPLE_IDEAS[kind === "cart" ? "cart" : kind === "welcome" ? "welcome" : "order"].map((i) => ({ ...i, text: ideaRounds > 1 ? `${i.text}\n\n(round ${ideaRounds})` : i.text })) };
  },
  suggest: async () => {
    await new Promise((resolve) => setTimeout(resolve, 900)); // long enough to see "Thinking of a reply…"
    suggestCalls += 1;
    if (suggestCalls % 2 === 1) return { ok: true, kind: "reply", text: "Yes, the Brass Lord Ganesha on Swing is in stock (1 left) at ₹2,940. 😊 Shall I send you a secure checkout link?" };
    return { ok: true, kind: "options", options: [
      { label: "Ask if they need anything else", text: "Is there anything else I can help you with? 😊" },
      { label: "Offer the checkout link", text: "Would you like me to create a secure checkout link for you? 🛒" },
    ] };
  },
  translateMany: async (token, texts) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    const answers = await Promise.all(texts.map((t) => Promise.resolve(ENGLISH_OF.find(([start]) => t.startsWith(start))).then((hit) => (hit ? { text: hit[1], from: hit[2] } : { text: t, from: "en" }))));
    return { ok: true, results: answers };
  },
  translate: async (_token, text) => {
    const known = ENGLISH_OF.find(([start]) => text.startsWith(start) && !text.startsWith("mujhe") && !text.startsWith("ನಮಸ್ಕಾರ"));
    if (known) return { ok: true, text: known[1], from: known[2] };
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
  assistant: () => ok(assistant),
  assistantSave: async (_t, f) => {
    if (f.intent === "resume") assistant = { ...assistant, autoResume: f.autoResume === "true", autoResumeMinutes: Number(f.autoResumeMinutes) };
    if (f.intent === "resume_except") {
      const ids = (text?: string) => (text ?? "").split(",").filter(Boolean);
      const kept = (assistant.resumeExcept ?? []).filter((c) => !ids(f.remove).includes(c.waId));
      const added = CHATS.filter((c) => ids(f.add).includes(c.waId)).map(({ waId, name, phone }) => ({ waId, name, phone }));
      assistant = { ...assistant, resumeExcept: [...kept, ...added].sort((a, b) => a.name.localeCompare(b.name)) };
    }
    return { ok: true, message: "Saved." };
  },
  automations: () => ok(AUTOMATIONS),
  automationsAction: async () => ({ ok: true, message: "Saved." }),
  activity: (_t, kind, before) => {
    const list = kind === "failed" ? ACTIVITY.filter((r) => r.status === "FAILED") : kind === "all" ? ACTIVITY : ACTIVITY.filter((r) => r.kind === kind);
    const start = before?.startsWith("m") ? Number(before.slice(1)) || 0 : 0;
    const end = start + ACTIVITY_PAGE;
    return ok({ kind, items: list.slice(start, end), next: end < list.length ? `m${end}` : null });
  },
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
