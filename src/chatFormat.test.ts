import assert from "node:assert/strict";
import { test } from "node:test";
import { chatCountLabel, modeLabel, stampOf, startOfToday } from "./chatFormat";

const NOW = new Date(2026, 11, 15, 18, 30);

test("a message from today shows its time, an older one shows its day, and no date shows nothing", () => {
  assert.match(stampOf(new Date(2026, 11, 15, 9, 5).toISOString(), NOW), /9:05|09:05/);
  assert.match(stampOf(new Date(2026, 11, 3, 9, 5).toISOString(), NOW), /3/);
  assert.equal(stampOf(null, NOW), "");
  assert.equal(stampOf("not a date", NOW), "");
});

test("who is answering a chat is said in plain words", () => {
  assert.equal(modeLabel("ai"), "AI is replying");
  assert.equal(modeLabel("human"), "You are replying");
  assert.equal(modeLabel("paused"), "AI is paused");
  assert.equal(modeLabel("something else"), "AI is paused");
});

test("the line under Chats says how many chats the selected tab holds", () => {
  assert.equal(chatCountLabel("all", 128, 100, false), "128 chats · latest 100 shown");
  assert.equal(chatCountLabel("all", 42, 42, false), "42 chats");
  assert.equal(chatCountLabel("all", 1, 1, false), "1 chat");
  assert.equal(chatCountLabel("all", 0, 0, false), "No chats yet");
  assert.equal(chatCountLabel("unread", 6, 6, false), "6 unread chats");
  assert.equal(chatCountLabel("unread", 1, 1, false), "1 unread chat");
  assert.equal(chatCountLabel("unread", 0, 0, false), "No unread chats");
  assert.equal(chatCountLabel("human", 3, 3, false), "3 chats need a person");
  assert.equal(chatCountLabel("human", 1, 1, false), "1 chat needs a person");
  assert.equal(chatCountLabel("ai", 5, 5, false), "5 chats handled by AI");
  assert.equal(chatCountLabel("pinned", 2, 2, false), "2 pinned chats");
  assert.equal(chatCountLabel("resolved", 0, 0, false), "No resolved chats");
  assert.equal(chatCountLabel("archived", 9, 9, false), "9 archived chats");
});

test("while searching the line counts the matches, and a tab it does not know still gets a plain count", () => {
  assert.equal(chatCountLabel("all", 4, 4, true), "4 chats found");
  assert.equal(chatCountLabel("unread", 1, 1, true), "1 chat found");
  assert.equal(chatCountLabel("all", 0, 0, true), "No chats found");
  assert.equal(chatCountLabel("mystery", 7, 7, false), "7 chats");
});

test("a damaged number never shows as NaN or a negative count", () => {
  assert.equal(chatCountLabel("all", Number.NaN, 0, false), "No chats yet");
  assert.equal(chatCountLabel("all", -3, 0, false), "No chats yet");
  assert.equal(chatCountLabel("all", 12.9, 12, false), "12 chats");
});

test("the Today tab counts today's chats in words", () => {
  assert.equal(chatCountLabel("today", 5, 5, false), "5 chats today");
  assert.equal(chatCountLabel("today", 1, 1, false), "1 chat today");
  assert.equal(chatCountLabel("today", 0, 0, false), "No chats today");
  assert.equal(chatCountLabel("today", 4, 4, true), "4 chats found");
});

test("today starts at this phone's own midnight, not the server's", () => {
  const afternoon = new Date(2026, 11, 24, 15, 30, 12);
  assert.equal(startOfToday(afternoon).getTime(), new Date(2026, 11, 24, 0, 0, 0, 0).getTime());
  assert.equal(startOfToday(new Date(2026, 11, 24, 0, 0, 0, 0)).getTime(), new Date(2026, 11, 24).getTime());
  assert.equal(startOfToday(new Date(2026, 11, 24, 23, 59, 59, 999)).getTime(), new Date(2026, 11, 24).getTime());
});
