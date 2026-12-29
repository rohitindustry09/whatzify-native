const TOKEN = /^wzm_[A-Za-z0-9_-]{43}$/;
const HOLD_BACK_MS = { handoff: 15_000, message: 60_000 }; // the same as the phone's notifications: a busy chat must not buzz every second
const WORDING = {
  handoff: { title: "A customer needs a person", body: "Open Whatzify to reply." },
  message: { title: "New customer message", body: "Open Whatzify to read it." },
};

/** The token inside the saved sign-in, or null when there is none that looks right. */
function tokenOf(saved) {
  try {
    const token = JSON.parse(saved)?.token;
    return typeof token === "string" && TOKEN.test(token) ? token : null;
  } catch {
    return null;
  }
}

const waiting = (chats) => new Map(chats.filter((c) => typeof c?.waId === "string").map((c) => [c.waId, Number.isFinite(c.unread) ? c.unread : 0]));

/** What is worth telling: a chat that was not waiting for a person before, or more unread messages in one that was. */
function newsIn(before, after) {
  let grew = false;
  for (const [waId, unread] of after) {
    if (unread > 0 && !before.has(waId)) return "handoff";
    if (unread > (before.get(waId) ?? 0)) grew = true;
  }
  return grew ? "message" : null;
}

/**
 * Tells you on this computer when a customer needs a person, also while the window is closed. Like the phone's notifications, an alert
 * never carries a customer's name, number or message. `tick` takes one look; the caller decides how often.
 */
function createAlerts({ token, enabled, inFront, ask, show, now = Date.now }) {
  let seen = null; // { token, marker, chats } from the last look; null until the first one, so what was already waiting is not announced
  let looking = null;
  const lastShown = new Map();

  const announce = (kind) => {
    const before = lastShown.get(kind);
    if (before !== undefined && now() - before < HOLD_BACK_MS[kind]) return;
    lastShown.set(kind, now());
    show(WORDING[kind]);
  };

  const look = async () => {
    const mine = await token();
    if (!mine) { seen = null; return; }
    if (seen?.token !== mine) seen = null;
    const pulse = await ask("/api/m/pulse", mine);
    const marker = pulse.status === 200 ? pulse.body?.marker : null;
    if (typeof marker !== "string" || marker === seen?.marker) return;
    const list = await ask("/api/m/chats?f=human&q=", mine);
    if (list.status !== 200 || !Array.isArray(list.body?.chats)) return;
    const chats = waiting(list.body.chats);
    const news = seen ? newsIn(seen.chats, chats) : null;
    seen = { token: mine, marker, chats };
    if (news && !inFront() && (await enabled())) announce(news);
  };

  return {
    tick() {
      looking ??= look().catch(() => undefined).finally(() => { looking = null; }); // offline: the next look finds what was missed
      return looking;
    },
  };
}

module.exports = { createAlerts, tokenOf };
