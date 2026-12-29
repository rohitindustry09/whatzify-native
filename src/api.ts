/**
 * The phone's calls to the Whatzify server. Every call returns a result and never throws, so a screen can always show
 * something sensible. The device token goes in the Authorization header only, never in an address.
 */
import { DESKTOP_ORIGIN } from "./desktop";
import { isPlainVersion, type ReleaseInfo } from "./appVersion";
import { parseCall, type ChatCall } from "./calls";
import { startOfToday } from "./chatFormat";
import { SUGGEST_WAIT_MS } from "./suggest";
import { IDEAS_WAIT_MS, type IdeasAsk, type TemplateIdea } from "./templateIdeas";
export type FailureReason = "invalid_code" | "rate_limited" | "unauthorized" | "network" | "server";
export type Failure = { ok: false; reason: FailureReason; retryAfterSec?: number };

export type PairResult = { ok: true; token: string; shop: string; deviceId: string; deviceName: string } | Failure;
export type PingResult = { ok: true; shop: string; deviceName: string } | Failure;
export type UnlinkResult = { ok: true } | Failure;

export type ChatSummary = {
  waId: string; name: string; preview: string; unread: number; pinned: boolean; aiMode: string; status: string; at: string | null; tags: string[];
  /** The digits of the customer's number; empty when WhatsApp hides it (or the server is an older one). */
  phone: string;
};
/** total is every chat the tab or search matches; chats are only the newest ones the server sends, so total can be larger. */
export type ChatListData = { filter: string; q: string; total: number; totalUnread: number; chats: ChatSummary[] };
export type ChatListResult = ({ ok: true } & ChatListData) | Failure;

export type ChatContact = {
  waId: string; name: string; aiMode: string; status: string; archived: boolean; pinned: boolean; blocked: boolean; optedOut: boolean;
  tags: string[]; notes: string; reason: string; since: string; phone: string; unread: number;
};
/** A photo, video, voice note or file the customer sent. url is a path on this server (empty when it could not be saved). */
export type ChatMedia = { id: string; kind: "image" | "video" | "audio" | "document"; mime: string; name: string | null; size: number; note?: "too_large" | "failed"; url: string };
export type ChatMessage = { id: string; role: string; body: string; status: string; source: string; createdAt: string; cards: unknown[]; error?: string; media?: ChatMedia };
export type ChatResult = { ok: true; contact: ChatContact; messages: ChatMessage[]; calls: ChatCall[] } | Failure | { ok: false; reason: "not_found" };

/** What the store and the assistant know about one customer: their interests and needs, their cart, and their Shopify orders. */
export type ShopperOrder = { number: string; placed: string; fulfillment: string; payment: string; cancelled: boolean; items: string[]; total: string; tracking: string };
export type ShopperProfile = {
  contact: { waId: string; name: string; phone: string; since: string; status: string; tags: string[] };
  interest: { journey: string; interests: string[]; budgetMax: number | null; notInterestedIn: string[]; mood: string[]; frustrations: number };
  needs: { key: string; value: string; status: string }[];
  questions: { topic: string; stage: string }[];
  cart: { lines: { title: string; variant: string; qty: number; price: string; currency: string }[]; total: string };
  orders: { status: "ok" | "none" | "unavailable"; orders: ShopperOrder[] };
};
export type ShopperResult = { ok: true; profile: ShopperProfile } | Failure | { ok: false; reason: "not_found" };

export type PulseResult = { ok: true; marker: string } | Failure;

export type HomeChat = { waId: string; name: string; preview: string; unread: number; aiMode: string };
export type HomeData = {
  status: string; phone: string | null; open: number; unread: number; human: number; received: number; aiReplies: number; agentReplies: number; carts: number; recent: HomeChat[];
};
export type HomeResult = ({ ok: true } & HomeData) | Failure;

export type Disconnect = { at: string; code: number | null; reason: string };
export type WhatsappData = {
  status: string; phone: string | null; linked: boolean; error: string | null; lastConnectedAt: string | null; lastInboundAt: string | null; lastOutboundAt: string | null;
  queued: number; failed: number; workerDown: boolean; commandPending: boolean; disconnects: Disconnect[]; lastFailure: { error: string; at: string } | null;
};
export type WhatsappResult = ({ ok: true } & WhatsappData) | Failure;
/** Logging out, and linking a new number by QR, are done on the desktop in Shopify admin: the phone cannot ask for them. */
export type WhatsappCommand = "start" | "restart" | "stop" | "retryFailed";
export type CommandResult = { ok: true } | Failure;

export type AutoState = { status: string; detail: string } | null;
/** Plain sentences from the server: why the order has its status, and why each message was sent, is waiting or was not sent. */
export type OrderWhy = { status: string; confirmation: string; shipping: string; review: string };
export type OrderRow = {
  id: string; name: string; placed: string; customer: string; phone: string; email: string; payment: string; fulfillment: string; items: string; total: string;
  note: string; // what is written on the order in Shopify; empty from an older server
  why: OrderWhy | null; // null from an older server
  conf: AutoState; answer: string | null; ship: AutoState;
};
export type OrdersQuery = { q: string; days: number | null; status: string };
export type OrdersData = { q: string; days: number | null; status: string; error: string | null; orders: OrderRow[]; total: number; counts: Record<string, number>; capped: boolean; /** set when Shopify was slow or down and this is the last list it sent */ asOf: string | null };
export type OrdersResult = ({ ok: true } & OrdersData) | Failure;
export type OrderIntent = "send_confirmation" | "send_shipping";
export type Persona = { assistantName: string; tone: string; language: string; welcomeMessage: string; responseLength: string; instructions: string; sessionIdleMinutes: number };
export type AssistantVersion = { id: string; version: number; at: string; name: string };
/** A chat left out of auto-resume. */
export type ExceptChat = { waId: string; name: string; phone: string };
export type AssistantData = {
  version: number; storeName: string; autoResume: boolean; autoResumeMinutes: number; cfg: Persona; versions: AssistantVersion[];
  /** null: the server is an older one that cannot leave chats out yet. */
  resumeExcept: ExceptChat[] | null;
};
export type AssistantResult = ({ ok: true } & AssistantData) | Failure;
/** Text fields only, the same names the Shopify page's form uses. */
export type SettingsFields = Record<string, string>;
export type SaveResult = { ok: true; message: string } | Failure | { ok: false; reason: "refused"; message: string };

export type AutomationRule = { kind: string; title: string; when: string; vars: string[]; enabled: boolean; template: string; defaultTemplate: string };
export type AutomationLog = { id: string; kind: string; title: string; order: string; to: string; status: string; detail: string; why: string; at: string };
/** The abandoned-cart reminders: on or off, the wording, up to three times and the hours messages may go out. */
export type AutomationCart = {
  kind: string; title: string; when: string; vars: string[]; enabled: boolean; template: string; defaultTemplate: string;
  delays: number[]; fromHour: number; toHour: number; limits: { minMinutes: number; maxMinutes: number; maxReminders: number };
};
export type AutomationsData = {
  rules: AutomationRule[];
  /** Null when the server is older than this feature: the tab is then left out. */
  cart: AutomationCart | null;
  audience: { mode: string; numbersText: string; applyToChat: boolean };
  chat: { welcome: string; welcomeDefault: string; detailsTemplate: string; detailsDefault: string };
  logs: AutomationLog[];
  /** What fills the WhatsApp previews: the store's own products. Empty from an older server; the phone's neutral samples are then used. */
  samples: Record<SampleSet, Record<string, string>>;
};
export type SampleSet = "order" | "cart" | "welcome" | "details";
export type AutomationsResult = ({ ok: true } & AutomationsData) | Failure;

/** One page of the Activity list: every message the automations and review requests sent, newest first. `next` is the marker for the page after, or null on the last. */
export type ActivityPage = { kind: string; items: AutomationLog[]; next: string | null };
export type ActivityResult = ({ ok: true } & ActivityPage) | Failure;
export const ACTIVITY_PAGE = 30;

export type PlaygroundMessage = { id: string; role: "user" | "assistant"; body: string; status: string; createdAt: string };
export type PlaygroundCartLine = { title: string; variantTitle: string; qty: number; price: string; currency: string; url: string };
export type PlaygroundData = {
  profiles: { id: string; label: string }[]; profile: { id: string; name: string }; scenarios: string[];
  messages: PlaygroundMessage[]; lastIntent: string | null; lastSource: string | null; memory: string; cart: PlaygroundCartLine[];
};
export type PlaygroundResult = ({ ok: true } & PlaygroundData) | Failure;
export type PlaygroundFields = { intent: "send" | "reset"; profile: string; text?: string };
export type PlaygroundActResult = { ok: true } | Failure | { ok: false; reason: "refused" };

export type ReviewAsk = { state: string; source: string; at: string; asks: number; detail: string };
export type ReviewRowData = { id: string; order: string; customer: string; phone: string; product: string; more: number; deliveredAt: string; estimated: boolean; ask: ReviewAsk | null; blocked: string };
export type ReviewUpcoming = { order: string; customer: string; product: string; due: string };
export type ReviewPerson = { order: string; customer: string; phone: string; product: string; state: string; at: string; detail: string };
export type ReviewTally = { total: number; received: number; read: number; sent: number; queued: number; failed: number; skipped: number };
export type ReviewBatch = { batchId: string; source: string; at: string; tally: ReviewTally; people: ReviewPerson[] };
export type ReviewLeftOut = { id: string; order: string; customer: string; product: string; status: string; reason: string };
export type ReviewsData = {
  days: number | null; error: string | null; capped: boolean; storeName: string; connected: boolean; whatsappReady: boolean; /** see OrdersData */ asOf: string | null;
  queue: { waiting: number; next: string | null; last: string | null };
  cfg: { autoEnabled: boolean; autoSince: string | null; delayDays: number; sendFromHour: number; sendToHour: number; dailyCap: number; hasReviewLink: boolean };
  leftOut: ReviewLeftOut[]; // orders Shopify calls delivered, whose note says they were not
  rows: ReviewRowData[]; upcoming: ReviewUpcoming[]; batches: ReviewBatch[];
};
export type ReviewsResult = ({ ok: true } & ReviewsData) | Failure;

export type OrderActionResult = { ok: true; message: string } | Failure | { ok: false; reason: "refused"; message: string };

/** What the phone can do to a chat. `value` sets an exact state, so a request sent twice cannot flip it back. */
export type PhoneAction =
  | { type: "send" | "note"; text: string; requestId?: string } // the id lets the server ignore a repeat, so a retry after a timeout cannot message the customer twice
  | { type: "notes"; text: string }
  | { type: "resend"; messageId: string; requestId?: string }
  | { type: "mode"; mode: "ai" | "paused" | "human" }
  | { type: "resolve" | "reopen" | "read" | "unread" }
  | { type: "archive" | "pin" | "block"; value?: boolean }
  | { type: "tag"; text: string; value?: boolean };
export type ActResult = { ok: true } | Failure | { ok: false; reason: "not_found" } | { ok: false; reason: "refused"; message: string };

export type PushStatusResult = { ok: true; enabled: boolean } | Failure;

/** A customer's message in English. `from` is the language Google detected ("kn", "hi", "en"…), or "" when it did not say. */
/** One follow-up the AI offers when the shop already had the last word. */
export type SuggestOption = { label: string; text: string };
/** The AI's drafted reply (or ready-made follow-ups) for a chat. Nothing is sent: a person reads it first. */
export type SuggestResult =
  | { ok: true; kind: "reply"; text: string }
  | { ok: true; kind: "options"; options: SuggestOption[] }
  | Failure
  | { ok: false; reason: "not_found" | "nothing_to_answer" | "too_slow" | "busy" | "unavailable" };

export type IdeasResult = { ok: true; ideas: TemplateIdea[] } | Failure | { ok: false; reason: "not_found" | "too_slow" | "busy" | "unavailable" };

export type TranslateManyResult = { ok: true; results: ({ text: string; from: string } | null)[] } | Failure | { ok: false; reason: "unavailable" };
export type TranslateResult = { ok: true; text: string; from: string } | Failure | { ok: false; reason: "too_long" } | { ok: false; reason: "unavailable" };

/** The newest build of this app the server knows about, per platform. null means nothing newer is published. */
export type ReleaseResult = { ok: true; release: { android: ReleaseInfo | null; ios: ReleaseInfo | null } } | Failure;

export type Api = {
  release: (token: string) => Promise<ReleaseResult>;
  /** Where to download the newest APK from, and the login to send with it. Always this server, never a third party. */
  downloadTarget: (token: string) => { url: string; headers: Record<string, string> };
  /** The full address of a customer's file, or "" when the path is not one this server hands out. The link itself carries the permission. */
  mediaUrl: (path: string) => string;
  pair: (code: string, deviceName: string) => Promise<PairResult>;
  ping: (token: string) => Promise<PingResult>;
  unlink: (token: string) => Promise<UnlinkResult>;
  /** `limit` asks for more than the newest 100. */
  chats: (token: string, filter: string, query: string, limit?: number) => Promise<ChatListResult>;
  chat: (token: string, waId: string) => Promise<ChatResult>;
  shopper: (token: string, waId: string) => Promise<ShopperResult>;
  pulse: (token: string) => Promise<PulseResult>;
  act: (token: string, waId: string, action: PhoneAction) => Promise<ActResult>;
  sendPicture: (token: string, waId: string, picture: { image: string; caption: string; requestId: string }) => Promise<ActResult>; // image is base64
  /** The AI drafts a reply to the customer's last message, or offers follow-ups. Slow: the AI runs on the store's own computer. */
  suggest: (token: string, waId: string) => Promise<SuggestResult>;
  /** Three wordings for one automatic message. Nothing is saved or sent. */
  templateIdeas: (token: string, ask: IdeasAsk) => Promise<IdeasResult>;
  /** One customer message into English. The server asks Google; the phone never does. */
  translate: (token: string, text: string) => Promise<TranslateResult>;
  /** Up to 20 messages of one chat. A null is a message that could not be translated. */
  translateMany: (token: string, texts: string[]) => Promise<TranslateManyResult>;
  home: (token: string) => Promise<HomeResult>;
  whatsapp: (token: string) => Promise<WhatsappResult>;
  whatsappCommand: (token: string, command: WhatsappCommand) => Promise<CommandResult>;
  orders: (token: string, query: OrdersQuery) => Promise<OrdersResult>;
  orderAction: (token: string, intent: OrderIntent, orderId: string) => Promise<OrderActionResult>;
  assistant: (token: string) => Promise<AssistantResult>;
  assistantSave: (token: string, fields: SettingsFields) => Promise<SaveResult>;
  automations: (token: string) => Promise<AutomationsResult>;
  automationsAction: (token: string, fields: SettingsFields) => Promise<SaveResult>;
  /** `before` is the `next` marker of the page before, or null for the newest page. */
  activity: (token: string, kind: string, before: string | null) => Promise<ActivityResult>;
  playground: (token: string, profile: string) => Promise<PlaygroundResult>;
  playgroundAct: (token: string, fields: PlaygroundFields) => Promise<PlaygroundActResult>;
  reviews: (token: string, days: number | null) => Promise<ReviewsResult>;
  reviewsStop: (token: string) => Promise<SaveResult>;
  /** Does the server send this phone notifications? */
  push: (token: string) => Promise<PushStatusResult>;
  /** Give the server this phone's push address (turns notifications on), or null (turns them off). */
  pushSet: (token: string, pushToken: string | null) => Promise<PushStatusResult>;
};

const MAX_REASON_CHARS = 200;

const DEFAULT_TIMEOUT_MS = 15_000; // the server itself gives up on Shopify after 8 seconds and then answers with what it has
const RETRY_AFTER_MS = [700, 2_000];
const RESTARTING = new Set([502, 503, 504]);
const PULSE_PATH = "/api/m/pulse";
const PLAYGROUND_TIMEOUT_MS = 60_000;
const TRANSLATE_CHAT_TIMEOUT_MS = 30_000; // twenty messages, a few at a time
const PICTURE_TIMEOUT_MS = 90_000; // a few megabytes over a slow phone connection
// Plain http is only for a computer on your own network while developing (the Android emulator reaches your PC at 10.0.2.2).
const PRIVATE_HOST = /^(localhost|127\.0\.0\.1|10\.0\.2\.2|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

// React Native sets __DEV__ to false in a released app. In tests it is not set at all, which counts as development.
const isDevelopmentBuild = () => (globalThis as { __DEV__?: boolean }).__DEV__ !== false;

export function assertSafeBaseUrl(raw: string): string {
  if (raw === DESKTOP_ORIGIN) return raw; // the desktop program passes these requests on to the server over https
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("The server address is not a valid web address."); }
  const secure = url.protocol === "https:";
  const development = isDevelopmentBuild() && url.protocol === "http:" && PRIVATE_HOST.test(url.hostname);
  if (!secure && !development) throw new Error("The server address must start with https://");
  return raw.replace(/\/+$/, "");
}

type Raw = { kind: "network" } | { kind: "response"; status: number; retryAfterSec?: number; body: Record<string, unknown> | null };

const asObject = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const text = (body: Record<string, unknown> | null, key: string): string | null => {
  const value = body?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
};

// What the server sends is checked before the app trusts it: a missing or wrong-typed field gets a harmless default.
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

/** One platform's release entry from the server, or null when it has no clean version. A missing or odd size and notes are harmless. */
function parseRelease(value: unknown): ReleaseInfo | null {
  const o = asObject(value);
  if (!o) return null;
  const version = str(o.version);
  if (!isPlainVersion(version)) return null;
  const size = o.sizeBytes;
  return { version, notes: str(o.notes), sizeBytes: typeof size === "number" && Number.isInteger(size) && size > 0 ? size : null };
}
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const flag = (v: unknown): boolean => v === true;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const parseSummary = (v: unknown): ChatSummary | null => {
  const o = asObject(v);
  const waId = o ? str(o.waId) : "";
  if (!o || !waId) return null;
  return {
    waId, name: str(o.name, `+${waId}`), preview: str(o.preview), unread: num(o.unread), pinned: flag(o.pinned), aiMode: str(o.aiMode, "ai"),
    status: str(o.status, "open"), at: typeof o.at === "string" ? o.at : null, tags: strings(o.tags), phone: str(o.phone),
  };
};

const parseExcept = (v: unknown): ExceptChat | null => {
  const o = asObject(v);
  const waId = o ? str(o.waId) : "";
  return o && waId ? { waId, name: str(o.name, `+${waId}`), phone: str(o.phone) } : null;
};

const MEDIA_KINDS = ["image", "video", "audio", "document"];
// Only a signed link to a saved file on this server: no other host, no folder tricks, no other page.
const MEDIA_PATH = /^\/media\/[A-Za-z0-9_-]{1,64}(\?e=\d{1,12}&s=[0-9a-f]{64})?$/;

const parseMedia = (v: unknown): ChatMedia | undefined => {
  const o = asObject(v);
  if (!o) return undefined;
  const id = str(o.id);
  const kind = str(o.kind);
  const mime = str(o.mime);
  if (!id || !mime || !MEDIA_KINDS.includes(kind)) return undefined;
  const note = o.note === "too_large" || o.note === "failed" ? o.note : undefined;
  return { id, kind: kind as ChatMedia["kind"], mime, name: str(o.name) || null, size: Math.max(0, num(o.size)), ...(note ? { note } : {}), url: str(o.url) };
};

const parseMessage = (v: unknown): ChatMessage | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  if (!o || !id || typeof o.body !== "string") return null;
  const error = str(o.error);
  const media = parseMedia(o.media);
  return {
    id, role: str(o.role, "user"), body: o.body, status: str(o.status, "sent"), source: str(o.source), createdAt: str(o.createdAt),
    cards: Array.isArray(o.cards) ? o.cards : [], ...(error ? { error } : {}), ...(media ? { media } : {}),
  };
};

const parseContact = (v: unknown): ChatContact | null => {
  const o = asObject(v);
  const waId = o ? str(o.waId) : "";
  if (!o || !waId) return null;
  return {
    waId, name: str(o.name, `+${waId}`), aiMode: str(o.aiMode, "ai"), status: str(o.status, "open"), archived: flag(o.archived), pinned: flag(o.pinned),
    blocked: flag(o.blocked), optedOut: flag(o.optedOut), tags: strings(o.tags), notes: str(o.notes), reason: str(o.reason), since: str(o.since), phone: str(o.phone),
    unread: num(o.unread),
  };
};

const orNull = (v: unknown): string | null => (typeof v === "string" ? v : null);

const parseShopperOrder = (v: unknown): ShopperOrder | null => {
  const o = asObject(v);
  const number = o ? str(o.number) : "";
  if (!o || !number) return null;
  return { number, placed: str(o.placed), fulfillment: str(o.fulfillment), payment: str(o.payment), cancelled: flag(o.cancelled), items: strings(o.items), total: str(o.total), tracking: str(o.tracking) };
};

const parseShopper = (v: unknown): ShopperProfile | null => {
  const o = asObject(v);
  const contact = o ? asObject(o.contact) : null;
  const waId = contact ? str(contact.waId) : "";
  if (!o || !contact || !waId) return null;
  const interest = asObject(o.interest) ?? {};
  const cart = asObject(o.cart) ?? {};
  const orders = asObject(o.orders) ?? {};
  const kinds = ["ok", "none", "unavailable"] as const;
  return {
    contact: { waId, name: str(contact.name, "+" + waId), phone: str(contact.phone), since: str(contact.since), status: str(contact.status, "open"), tags: strings(contact.tags) },
    interest: {
      journey: str(interest.journey, "browsing"), interests: strings(interest.interests), budgetMax: typeof interest.budgetMax === "number" && Number.isFinite(interest.budgetMax) ? interest.budgetMax : null,
      notInterestedIn: strings(interest.notInterestedIn), mood: strings(interest.mood), frustrations: num(interest.frustrations),
    },
    needs: rows(o.needs, (n) => { const r = asObject(n); return r && str(r.key) ? { key: str(r.key), value: str(r.value), status: str(r.status) } : null; }),
    questions: rows(o.questions, (n) => { const r = asObject(n); return r && str(r.topic) ? { topic: str(r.topic), stage: str(r.stage) } : null; }),
    cart: {
      lines: rows(cart.lines, (n) => { const r = asObject(n); return r && str(r.title) ? { title: str(r.title), variant: str(r.variant), qty: num(r.qty), price: str(r.price), currency: str(r.currency) } : null; }),
      total: str(cart.total),
    },
    orders: { status: kinds.find((k) => k === orders.status) ?? "unavailable", orders: rows(orders.orders, parseShopperOrder) },
  };
};

const parseHomeChat = (v: unknown): HomeChat | null => {
  const o = asObject(v);
  const waId = o ? str(o.waId) : "";
  if (!o || !waId) return null;
  return { waId, name: str(o.name, `+${waId}`), preview: str(o.preview), unread: num(o.unread), aiMode: str(o.aiMode, "ai") };
};

const parseDisconnect = (v: unknown): Disconnect | null => {
  const o = asObject(v);
  const at = o ? str(o.at) : "";
  if (!o || !at) return null;
  return { at, code: typeof o.code === "number" && Number.isFinite(o.code) ? o.code : null, reason: str(o.reason) };
};

const parseAuto = (v: unknown): AutoState => {
  const o = asObject(v);
  return o && typeof o.status === "string" ? { status: o.status, detail: str(o.detail) } : null;
};

const parseWhy = (v: unknown): OrderWhy | null => {
  const o = asObject(v);
  return o ? { status: str(o.status), confirmation: str(o.confirmation), shipping: str(o.shipping), review: str(o.review) } : null;
};

const parseOrder = (v: unknown): OrderRow | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  if (!o || !id) return null;
  return {
    id, name: str(o.name), placed: str(o.placed), customer: str(o.customer, "Guest"), phone: str(o.phone), email: str(o.email), payment: str(o.payment),
    fulfillment: str(o.fulfillment), items: str(o.items), total: str(o.total), note: str(o.note), why: parseWhy(o.why), conf: parseAuto(o.conf), answer: orNull(o.answer), ship: parseAuto(o.ship),
  };
};

const counts = (v: unknown): Record<string, number> => {
  const o = asObject(v) ?? {};
  return Object.fromEntries(Object.entries(o).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1])));
};

const parsePersona = (v: unknown): Persona => {
  const o = asObject(v) ?? {};
  return {
    assistantName: str(o.assistantName), tone: str(o.tone), language: str(o.language), welcomeMessage: str(o.welcomeMessage), responseLength: str(o.responseLength, "short"),
    instructions: str(o.instructions), sessionIdleMinutes: num(o.sessionIdleMinutes),
  };
};
const parseVersion = (v: unknown): AssistantVersion | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, version: num(o.version), at: str(o.at), name: str(o.name) } : null;
};
const parseRule = (v: unknown): AutomationRule | null => {
  const o = asObject(v);
  const kind = o ? str(o.kind) : "";
  return o && kind ? { kind, title: str(o.title, kind), when: str(o.when), vars: strings(o.vars), enabled: flag(o.enabled), template: str(o.template), defaultTemplate: str(o.defaultTemplate) } : null;
};
const hourOr = (v: unknown, fallback: number): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 23 ? v : fallback);
const positiveOr = (v: unknown, fallback: number): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback);
const parseCart = (v: unknown): AutomationCart | null => {
  const o = asObject(v);
  const kind = o ? str(o.kind) : "";
  if (!o || !kind) return null;
  const limits = asObject(o.limits) ?? {};
  const delays = (Array.isArray(o.delays) ? o.delays : []).filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d > 0);
  return {
    kind, title: str(o.title, "Abandoned cart reminders"), when: str(o.when), vars: strings(o.vars), enabled: flag(o.enabled), template: str(o.template), defaultTemplate: str(o.defaultTemplate),
    delays: delays.length > 0 ? delays : [30, 1440], fromHour: hourOr(o.fromHour, 9), toHour: hourOr(o.toHour, 21),
    limits: { minMinutes: positiveOr(limits.minMinutes, 15), maxMinutes: positiveOr(limits.maxMinutes, 10080), maxReminders: positiveOr(limits.maxReminders, 3) },
  };
};
const textsOf = (v: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(asObject(v) ?? {}).filter((e): e is [string, string] => typeof e[1] === "string"));
const parseSamples = (v: unknown): AutomationsData["samples"] => {
  const o = asObject(v) ?? {};
  return { order: textsOf(o.order), cart: textsOf(o.cart), welcome: textsOf(o.welcome), details: textsOf(o.details) };
};
const parseLog = (v: unknown): AutomationLog | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, kind: str(o.kind), title: str(o.title, str(o.kind)), order: str(o.order), to: str(o.to), status: str(o.status), detail: str(o.detail), why: str(o.why), at: str(o.at) } : null;
};

const nullableStr = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
const parsePlaygroundMessage = (v: unknown): PlaygroundMessage | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, role: o.role === "user" ? "user" : "assistant", body: str(o.body), status: str(o.status), createdAt: str(o.createdAt) } : null;
};
const parseCartLine = (v: unknown): PlaygroundCartLine | null => {
  const o = asObject(v);
  const title = o ? str(o.title) : "";
  return o && title ? { title, variantTitle: str(o.variantTitle), qty: num(o.qty), price: str(o.price), currency: str(o.currency), url: str(o.url) } : null;
};
const parseProfile = (v: unknown): { id: string; label: string } | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, label: str(o.label, id) } : null;
};
const parseAsk = (v: unknown): ReviewAsk | null => {
  const o = asObject(v);
  return o ? { state: str(o.state, "none"), source: str(o.source), at: str(o.at), asks: num(o.asks), detail: str(o.detail) } : null;
};
const parseReviewRow = (v: unknown): ReviewRowData | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, order: str(o.order), customer: str(o.customer), phone: str(o.phone), product: str(o.product), more: num(o.more), deliveredAt: str(o.deliveredAt), estimated: flag(o.estimated), ask: parseAsk(o.ask), blocked: str(o.blocked) } : null;
};
const parseLeftOut = (v: unknown): ReviewLeftOut | null => {
  const o = asObject(v);
  const id = o ? str(o.id) : "";
  return o && id ? { id, order: str(o.order), customer: str(o.customer, "Customer"), product: str(o.product), status: str(o.status), reason: str(o.reason) } : null;
};
const parseUpcoming = (v: unknown): ReviewUpcoming | null => {
  const o = asObject(v);
  const order = o ? str(o.order) : "";
  return o && order ? { order, customer: str(o.customer), product: str(o.product), due: str(o.due) } : null;
};
const parsePerson = (v: unknown): ReviewPerson | null => {
  const o = asObject(v);
  const order = o ? str(o.order) : "";
  return o && order ? { order, customer: str(o.customer), phone: str(o.phone), product: str(o.product), state: str(o.state, "none"), at: str(o.at), detail: str(o.detail) } : null;
};
const parseBatch = (v: unknown): ReviewBatch | null => {
  const o = asObject(v);
  const batchId = o ? str(o.batchId) : "";
  if (!o || !batchId) return null;
  const t = asObject(o.tally) ?? {};
  return { batchId, source: str(o.source), at: str(o.at), tally: { total: num(t.total), received: num(t.received), read: num(t.read), sent: num(t.sent), queued: num(t.queued), failed: num(t.failed), skipped: num(t.skipped) }, people: rows(o.people, parsePerson) };
};

const rows = <T>(v: unknown, parse: (item: unknown) => T | null): T[] => (Array.isArray(v) ? v.map(parse).filter((x): x is T => x !== null) : []);

type ApiOptions = { baseUrl: string; fetchFn?: typeof fetch; timeoutMs?: number; /** pauses before the second and third try of a page load */ retryAfterMs?: number[]; now?: () => Date };

export function createApi({ baseUrl, fetchFn = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, retryAfterMs = RETRY_AFTER_MS, now = () => new Date() }: ApiOptions): Api {
  const base = assertSafeBaseUrl(baseUrl);

  async function once(path: string, method: "GET" | "POST", payload: unknown, token: string | undefined, limitMs: number): Promise<Raw & { hung?: boolean }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limitMs);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (payload !== undefined) headers["Content-Type"] = "application/json";
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetchFn(`${base}${path}`, { method, headers, body: payload === undefined ? undefined : JSON.stringify(payload), signal: controller.signal, redirect: "error" });
      const body = await res.json().then(asObject, () => null);
      const wait = Number(res.headers.get("retry-after"));
      return { kind: "response", status: res.status, body, ...(Number.isFinite(wait) && wait > 0 ? { retryAfterSec: wait } : {}) };
    } catch {
      return { kind: "network", hung: controller.signal.aborted }; // offline, timed out, or the connection dropped
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Loading a page is tried again by itself after a dropped connection, or while the server is restarting (502, 503, 504). Anything that sends
   * or changes something is asked exactly once: the server may have done it before the connection dropped, and a customer must not get it twice.
   */
  async function request(path: string, method: "GET" | "POST", payload?: unknown, token?: string, limitMs = timeoutMs): Promise<Raw> {
    const pauses = method === "GET" && path !== PULSE_PATH ? retryAfterMs : []; // the pulse asks again in a few seconds anyway
    for (let attempt = 0; ; attempt++) {
      const raw = await once(path, method, payload, token, limitMs);
      const passing = raw.kind === "network" ? !raw.hung : RESTARTING.has(raw.status);
      if (!passing || attempt >= pauses.length) return raw;
      await new Promise((done) => setTimeout(done, pauses[attempt]));
    }
  }

  const NETWORK: Failure = { ok: false, reason: "network" };
  const SERVER: Failure = { ok: false, reason: "server" };

  /** One change to a chat: an action, a reply or a picture. */
  async function change(path: string, payload: unknown, token: string, limitMs?: number): Promise<ActResult> {
    const raw = await request(path, "POST", payload, token, limitMs);
    if (raw.kind === "network") return NETWORK; // for a send this is "not sure": the server may have got it
    if (raw.status === 200) return raw.body?.ok === true ? { ok: true } : SERVER;
    if (raw.status === 401) return { ok: false, reason: "unauthorized" };
    if (raw.status === 404) return { ok: false, reason: "not_found" };
    if (raw.status === 422) return { ok: false, reason: "refused", message: (text(raw.body, "error") ?? "That could not be done.").slice(0, MAX_REASON_CHARS) };
    if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
    return SERVER;
  }

  const pushStatus = (raw: Awaited<ReturnType<typeof request>>): PushStatusResult => {
    if (raw.kind === "network") return NETWORK;
    if (raw.status === 401) return { ok: false, reason: "unauthorized" };
    if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
    return raw.status === 200 && raw.body?.ok === true && typeof raw.body.enabled === "boolean" ? { ok: true, enabled: raw.body.enabled } : SERVER;
  };

  /** A settings change: the server answers with a sentence whether or not it was accepted. */
  async function save(token: string, path: string, fields: SettingsFields): Promise<SaveResult> {
    const raw = await request(path, "POST", fields, token);
    if (raw.kind === "network") return NETWORK;
    if (raw.status === 401) return { ok: false, reason: "unauthorized" };
    if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
    const message = text(raw.body, "message");
    if (raw.status !== 200 || !message) return SERVER;
    return raw.body?.ok === true ? { ok: true, message } : { ok: false, reason: "refused", message: message.slice(0, MAX_REASON_CHARS) };
  }

  return {
    async pair(code, deviceName) {
      const raw = await request("/api/m/pair", "POST", { code, deviceName });
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 200 && raw.body?.ok === true) {
        const token = text(raw.body, "token"), shop = text(raw.body, "shop"), deviceId = text(raw.body, "deviceId");
        if (token && shop && deviceId) return { ok: true, token, shop, deviceId, deviceName: text(raw.body, "deviceName") ?? deviceName };
      }
      if (raw.status === 401) return { ok: false, reason: "invalid_code" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      return SERVER;
    },
    async ping(token) {
      const raw = await request("/api/m/ping", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 200 && raw.body?.ok === true) {
        const shop = text(raw.body, "shop"), deviceName = text(raw.body, "deviceName");
        if (shop && deviceName) return { ok: true, shop, deviceName };
      }
      return raw.status === 401 ? { ok: false, reason: "unauthorized" } : SERVER;
    },
    mediaUrl: (path) => (MEDIA_PATH.test(path) ? `${base}${path}` : ""),
    downloadTarget: (token) => ({ url: `${base}/api/m/app-download`, headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.android.package-archive" } }),
    async release(token) {
      const raw = await request("/api/m/app-release", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 404) return { ok: true, release: { android: null, ios: null } }; // an older server without this page: no news
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const release = asObject(raw.body?.release);
      if (raw.status !== 200 || raw.body?.ok !== true || !release) return SERVER;
      return { ok: true, release: { android: parseRelease(release.android), ios: parseRelease(release.ios) } };
    },
    async unlink(token) {
      const raw = await request("/api/m/unlink", "POST", undefined, token);
      if (raw.kind === "network") return NETWORK;
      return raw.status === 200 || raw.status === 401 ? { ok: true } : SERVER; // 401: the server had already signed this phone out
    },
    async chats(token, filter, query, limit) {
      const since = filter === "today" ? `&since=${encodeURIComponent(startOfToday(now()).toISOString())}` : ""; // the server cannot know where this phone's day began
      const more = limit === undefined ? "" : `&n=${limit}`;
      const raw = await request(`/api/m/chats?f=${encodeURIComponent(filter)}&q=${encodeURIComponent(query)}${more}${since}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status !== 200 || raw.body?.ok !== true || !Array.isArray(raw.body.chats)) return SERVER;
      const chats = rows(raw.body.chats, parseSummary);
      const sent = raw.body.total; // an older server does not send a total: then the chats it did send are all there is to count
      const total = typeof sent === "number" && Number.isFinite(sent) && sent >= 0 ? Math.floor(sent) : chats.length;
      return { ok: true, filter: str(raw.body.filter, "all"), q: str(raw.body.q), total, totalUnread: num(raw.body.totalUnread), chats };
    },
    async chat(token, waId) {
      const raw = await request(`/api/m/chats/${encodeURIComponent(waId)}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 404) return { ok: false, reason: "not_found" };
      const contact = raw.status === 200 && raw.body?.ok === true ? parseContact(raw.body.contact) : null;
      if (!contact || !Array.isArray(raw.body?.messages)) return SERVER;
      return { ok: true, contact, messages: rows(raw.body.messages, parseMessage), calls: rows(raw.body.calls, parseCall) }; // a server from before calls sends none
    },
    async shopper(token, waId) {
      const raw = await request(`/api/m/chats/${encodeURIComponent(waId)}/profile`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 404) return { ok: false, reason: "not_found" };
      const profile = raw.status === 200 && raw.body?.ok === true ? parseShopper(raw.body.profile) : null;
      return profile ? { ok: true, profile } : SERVER;
    },
    async pulse(token) {
      const raw = await request(PULSE_PATH, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const marker = raw.status === 200 && raw.body?.ok === true ? text(raw.body, "marker") : null;
      return marker ? { ok: true, marker } : SERVER;
    },
    act: (token, waId, action) => change(`/api/m/chats/${encodeURIComponent(waId)}/action`, action, token),
    sendPicture: (token, waId, picture) => change(`/api/m/chats/${encodeURIComponent(waId)}/picture`, picture, token, PICTURE_TIMEOUT_MS),
    async suggest(token, waId) {
      const raw = await request(`/api/m/chats/${encodeURIComponent(waId)}/suggest`, "POST", undefined, token, SUGGEST_WAIT_MS);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 404) return { ok: false, reason: "not_found" };
      if (raw.status === 422) return { ok: false, reason: "nothing_to_answer" };
      if (raw.status === 429) return raw.body?.error === "busy" ? { ok: false, reason: "busy" } : { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      if (raw.status === 502) return { ok: false, reason: "unavailable" };
      if (raw.status === 504) return { ok: false, reason: "too_slow" };
      if (raw.status !== 200 || raw.body?.ok !== true) return SERVER;
      const draft = text(raw.body, "suggestion");
      if (draft) return { ok: true, kind: "reply", text: draft };
      const options = rows(raw.body.options, (o) => {
        const item = asObject(o);
        const label = text(item, "label"), words = text(item, "text");
        return label && words ? { label, text: words } : null;
      });
      return options.length ? { ok: true, kind: "options", options } : SERVER;
    },
    async templateIdeas(token, ask) {
      const raw = await request("/api/m/template-suggest", "POST", ask, token, IDEAS_WAIT_MS);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 404) return { ok: false, reason: "not_found" };
      if (raw.status === 429) return { ok: false, reason: raw.body?.error === "busy" ? "busy" : "rate_limited" };
      if (raw.status === 502) return { ok: false, reason: "unavailable" };
      if (raw.status === 504) return { ok: false, reason: "too_slow" };
      const ideas = raw.status === 200 && raw.body?.ok === true ? rows(raw.body.ideas, (v) => {
        const words = text(asObject(v), "text");
        return words ? { style: text(asObject(v), "style") || "Idea", text: words } : null;
      }) : [];
      return ideas.length > 0 ? { ok: true, ideas } : SERVER;
    },
    async translate(token, message) {
      const raw = await request("/api/m/translate", "POST", { text: message }, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      if (raw.status === 400 && raw.body?.error === "too_long") return { ok: false, reason: "too_long" };
      if (raw.status === 502) return { ok: false, reason: "unavailable" };
      const translated = raw.status === 200 && raw.body?.ok === true ? text(raw.body, "text") : null;
      return translated ? { ok: true, text: translated, from: text(raw.body, "from") ?? "" } : SERVER;
    },
    async translateMany(token, texts) {
      const raw = await request("/api/m/translate", "POST", { texts }, token, TRANSLATE_CHAT_TIMEOUT_MS);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      if (raw.status === 502) return { ok: false, reason: "unavailable" };
      const results = raw.status === 200 && raw.body?.ok === true ? raw.body.results : null;
      if (!Array.isArray(results) || results.length !== texts.length) return SERVER;
      return { ok: true, results: results.map((r) => { const words = text(asObject(r), "text"); return words ? { text: words, from: text(asObject(r), "from") ?? "" } : null; }) };
    },
    async home(token) {
      const raw = await request("/api/m/home", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true ? raw.body : null;
      if (!b) return SERVER;
      return {
        ok: true, status: str(b.status, "IDLE"), phone: orNull(b.phone), open: num(b.open), unread: num(b.unread), human: num(b.human), received: num(b.received),
        aiReplies: num(b.aiReplies), agentReplies: num(b.agentReplies), carts: num(b.carts), recent: rows(b.recent, parseHomeChat),
      };
    },
    async whatsapp(token) {
      const raw = await request("/api/m/whatsapp", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true ? raw.body : null;
      if (!b) return SERVER;
      const failure = asObject(b.lastFailure);
      return {
        ok: true, status: str(b.status, "IDLE"), phone: orNull(b.phone), linked: flag(b.linked), error: orNull(b.error), lastConnectedAt: orNull(b.lastConnectedAt),
        lastInboundAt: orNull(b.lastInboundAt), lastOutboundAt: orNull(b.lastOutboundAt), queued: num(b.queued), failed: num(b.failed), workerDown: flag(b.workerDown),
        commandPending: flag(b.commandPending), disconnects: rows(b.disconnects, parseDisconnect),
        lastFailure: failure && typeof failure.error === "string" ? { error: failure.error, at: str(failure.at) } : null,
      };
    },
    async whatsappCommand(token, command) {
      const raw = await request("/api/m/whatsapp/command", "POST", { intent: command }, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 200 && raw.body?.ok === true) return { ok: true };
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      return SERVER;
    },
    async orders(token, query) {
      const days = query.days === null ? "all" : String(query.days);
      const raw = await request(`/api/m/orders?q=${encodeURIComponent(query.q)}&days=${days}&status=${encodeURIComponent(query.status)}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true && Array.isArray(raw.body.orders) ? raw.body : null;
      if (!b) return SERVER;
      return {
        ok: true, q: str(b.q), days: typeof b.days === "number" ? b.days : null, status: str(b.status, "all"), error: orNull(b.error), orders: rows(b.orders, parseOrder),
        total: num(b.total), counts: counts(b.counts), capped: flag(b.capped), asOf: nullableStr(b.asOf),
      };
    },
    async orderAction(token, intent, orderId) {
      const raw = await request("/api/m/orders/action", "POST", { intent, orderId }, token);
      if (raw.kind === "network") return NETWORK; // not sure: the server may have sent it
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      const message = text(raw.body, "message");
      if (raw.status !== 200 || !message) return SERVER;
      return raw.body?.ok === true ? { ok: true, message } : { ok: false, reason: "refused", message: message.slice(0, MAX_REASON_CHARS) };
    },
    async assistant(token) {
      const raw = await request("/api/m/assistant", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true && asObject(raw.body.cfg) ? raw.body : null;
      if (!b) return SERVER;
      return {
        ok: true, version: num(b.version), storeName: str(b.storeName), cfg: parsePersona(b.cfg), versions: rows(b.versions, parseVersion),
        autoResume: b.autoResume === true, autoResumeMinutes: typeof b.autoResumeMinutes === "number" && Number.isFinite(b.autoResumeMinutes) ? b.autoResumeMinutes : 30,
        resumeExcept: Array.isArray(b.resumeExcept) ? rows(b.resumeExcept, parseExcept) : null,
      };
    },
    assistantSave: (token, fields) => save(token, "/api/m/assistant", fields),
    async automations(token) {
      const raw = await request("/api/m/automations", "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true && Array.isArray(raw.body.rules) ? raw.body : null;
      if (!b) return SERVER;
      const audience = asObject(b.audience) ?? {};
      const chat = asObject(b.chat) ?? {};
      return {
        ok: true, rules: rows(b.rules, parseRule), cart: parseCart(b.cart), audience: { mode: str(audience.mode, "all"), numbersText: str(audience.numbersText), applyToChat: audience.applyToChat !== false },
        chat: { welcome: str(chat.welcome), welcomeDefault: str(chat.welcomeDefault), detailsTemplate: str(chat.detailsTemplate), detailsDefault: str(chat.detailsDefault) }, logs: rows(b.logs, parseLog),
        samples: parseSamples(b.samples),
      };
    },
    automationsAction: (token, fields) => save(token, "/api/m/automations", fields),
    async activity(token, kind, before) {
      const raw = await request(`/api/m/activity?kind=${encodeURIComponent(kind)}&limit=${ACTIVITY_PAGE}${before ? `&before=${encodeURIComponent(before)}` : ""}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status !== 200 || raw.body?.ok !== true || !Array.isArray(raw.body.items)) return SERVER;
      return { ok: true, kind: str(raw.body.kind, kind), items: rows(raw.body.items, parseLog), next: nullableStr(raw.body.next) };
    },
    async playground(token, profile) {
      const raw = await request(`/api/m/playground?p=${encodeURIComponent(profile)}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true && asObject(raw.body.profile) ? raw.body : null;
      if (!b) return SERVER;
      const p = asObject(b.profile) ?? {};
      return {
        ok: true, profiles: rows(b.profiles, parseProfile), profile: { id: str(p.id), name: str(p.name) }, scenarios: strings(b.scenarios),
        messages: rows(b.messages, parsePlaygroundMessage), lastIntent: nullableStr(b.lastIntent), lastSource: nullableStr(b.lastSource), memory: str(b.memory), cart: rows(b.cart, parseCartLine),
      };
    },
    async playgroundAct(token, fields) {
      // the assistant can take a while to answer, so a send waits much longer than the other calls
      const raw = await request("/api/m/playground", "POST", fields, token, PLAYGROUND_TIMEOUT_MS);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      if (raw.status === 429) return { ok: false, reason: "rate_limited", ...(raw.retryAfterSec ? { retryAfterSec: raw.retryAfterSec } : {}) };
      if (raw.status !== 200 || typeof raw.body?.ok !== "boolean") return SERVER;
      return raw.body.ok ? { ok: true } : { ok: false, reason: "refused" };
    },
    async reviews(token, days) {
      const raw = await request(`/api/m/reviews?days=${days === null ? "all" : days}`, "GET", undefined, token);
      if (raw.kind === "network") return NETWORK;
      if (raw.status === 401) return { ok: false, reason: "unauthorized" };
      const b = raw.status === 200 && raw.body?.ok === true && Array.isArray(raw.body.rows) ? raw.body : null;
      if (!b) return SERVER;
      const q = asObject(b.queue) ?? {};
      const c = asObject(b.cfg) ?? {};
      return {
        ok: true, days: typeof b.days === "number" ? b.days : null, error: nullableStr(b.error), capped: flag(b.capped), asOf: nullableStr(b.asOf), storeName: str(b.storeName), connected: flag(b.connected), whatsappReady: flag(b.whatsappReady),
        queue: { waiting: num(q.waiting), next: nullableStr(q.next), last: nullableStr(q.last) },
        cfg: { autoEnabled: flag(c.autoEnabled), autoSince: nullableStr(c.autoSince), delayDays: num(c.delayDays), sendFromHour: num(c.sendFromHour), sendToHour: num(c.sendToHour), dailyCap: num(c.dailyCap), hasReviewLink: flag(c.hasReviewLink) },
        leftOut: rows(b.leftOut, parseLeftOut), rows: rows(b.rows, parseReviewRow), upcoming: rows(b.upcoming, parseUpcoming), batches: rows(b.batches, parseBatch),
      };
    },
    reviewsStop: (token) => save(token, "/api/m/reviews", { intent: "stopQueue" }),
    push: async (token) => pushStatus(await request("/api/m/push", "GET", undefined, token)),
    pushSet: async (token, pushToken) => pushStatus(await request("/api/m/push", "POST", { token: pushToken }, token)),
  };
}
