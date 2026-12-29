import assert from "node:assert/strict";
import { test } from "node:test";
import { chosenChats, exceptChanges, exceptCount, exceptFields, hasChanges, nextLimit, numberLabel, rowLine, rowTitle, toggleChat, type PickChat } from "./resumeExcept";

const chat = (waId: string, name: string, over: Partial<PickChat> = {}): PickChat => ({ waId, name, phone: waId, preview: "", ...over });

test("an Indian number is spaced the way people read it, any other keeps its digits, and a hidden one says so", () => {
  assert.equal(numberLabel("919876543210"), "+91 98765 43210");
  assert.equal(numberLabel("447700900123"), "+447700900123");
  assert.equal(numberLabel("9198765"), "+9198765");
  assert.equal(numberLabel(""), "Number hidden by WhatsApp");
});

test("a row shows the name with the number and last message under it; without a name the number is the title and is not said twice", () => {
  const named = chat("919876543210", "Asha", { preview: "Is it in *stock*?" });
  assert.equal(rowTitle(named), "Asha");
  assert.equal(rowLine(named), "+91 98765 43210 · Is it in stock?");
  assert.equal(rowLine(chat("919876543210", "Asha")), "+91 98765 43210");
  const nameless = chat("919876543210", "+919876543210", { preview: "Hi" });
  assert.equal(rowTitle(nameless), "+91 98765 43210");
  assert.equal(rowLine(nameless), "Hi");
  assert.equal(rowLine({ ...nameless, preview: "" }), "No messages yet");
  assert.equal(rowLine(chat("123456789012345", "Maya", { phone: "", preview: "Hello" })), "Number hidden by WhatsApp · Hello");
});

test("tapping a chat chooses it, tapping again lets it go, and the earlier choice is never changed in place", () => {
  const none: ReadonlySet<string> = new Set();
  const one = toggleChat(none, "1");
  assert.deepEqual([...one], ["1"]);
  assert.deepEqual([...toggleChat(toggleChat(one, "2"), "1")], ["2"]);
  assert.equal(none.size, 0);
  assert.deepEqual([...one], ["1"]);
});

test("only the difference from what is saved is sent", () => {
  const changes = exceptChanges(["1", "2"], new Set(["2", "3", "4"]));
  assert.deepEqual(changes, { add: ["3", "4"], remove: ["1"] });
  assert.deepEqual(exceptFields(changes), { intent: "resume_except", add: "3,4", remove: "1" });
  assert.equal(hasChanges(changes), true);
  assert.equal(hasChanges(exceptChanges(["1"], new Set(["1"]))), false, "ticking and unticking the same chat leaves nothing to save");
});

test("the chosen chats are listed by name and can be searched by name or number, however the number is typed", () => {
  const known = new Map([chat("919876543210", "Ravi"), chat("447700900123", "asha"), chat("911111122222", "Not chosen")].map((c) => [c.waId, c]));
  const chosen = new Set(["919876543210", "447700900123"]);
  const names = (q: string) => chosenChats(known, chosen, q).map((c) => c.name);
  assert.deepEqual(names(""), ["asha", "Ravi"]);
  assert.deepEqual(names("RAV"), ["Ravi"]);
  assert.deepEqual(names("+91 98765"), ["Ravi"]);
  assert.deepEqual(names("zzz"), []);
  assert.deepEqual(names("+"), ["asha", "Ravi"], "a lone plus sign is not a search");
});

test("scrolling to the end asks for one more page until every chat is there or the server's ceiling is reached", () => {
  assert.equal(nextLimit(100, 100, 250), 200);
  assert.equal(nextLimit(200, 200, 250), 300);
  assert.equal(nextLimit(300, 250, 250), null, "all of them are shown");
  assert.equal(nextLimit(1000, 1000, 4000), null, "the most one request may ask for");
  assert.equal(nextLimit(200, 100, 250), null, "a server that ignores the bigger page is not asked for ever");
});

test("the count reads naturally", () => {
  assert.equal(exceptCount(0), "None chosen");
  assert.equal(exceptCount(1), "1 chat chosen");
  assert.equal(exceptCount(12), "12 chats chosen");
});
