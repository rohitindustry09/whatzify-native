import assert from "node:assert/strict";
import { test } from "node:test";
import { slideBetween, type Route } from "./slide";

const tab = (key: string, order: number): Route => ({ key, group: "tabs", depth: 0, order });
const sub = (key: string, group: string, order: number): Route => ({ key, group, depth: 1, order });

test("staying on the same page does not move anything", () => {
  assert.equal(slideBetween(tab("home", 0), tab("home", 0)), null);
});

test("a tab further along the bar slides in from the right and pushes the old one out to the left", () => {
  assert.deepEqual(slideBetween(tab("home", 0), tab("orders", 2)), { enterFrom: 1, leaveTo: -1, enterOnTop: true });
});

test("a tab earlier in the bar slides in from the left", () => {
  assert.deepEqual(slideBetween(tab("orders", 2), tab("home", 0)), { enterFrom: -1, leaveTo: 1, enterOnTop: true });
});

test("opening a page inside a tab slides it over the top from the right while the old one drifts a little to the left", () => {
  const slide = slideBetween({ key: "more", group: "more", depth: 0, order: 4 }, sub("more:assistant", "more", 4));
  assert.deepEqual(slide, { enterFrom: 1, leaveTo: -0.3, enterOnTop: true });
});

test("going back out of a page slides it away to the right and reveals the one under it", () => {
  const slide = slideBetween(sub("more:assistant", "more", 4), { key: "more", group: "more", depth: 0, order: 4 });
  assert.deepEqual(slide, { enterFrom: -0.3, leaveTo: 1, enterOnTop: false });
});

test("a page opened from one tab and a different tab pressed afterwards slide by tab position, not as a push or pop", () => {
  const slide = slideBetween(sub("more:assistant", "more", 4), tab("orders", 2));
  assert.deepEqual(slide, { enterFrom: -1, leaveTo: 1, enterOnTop: true });
});

test("opening a chat slides it over the pages and closing it slides it back away", () => {
  const pages: Route = { key: "tabs", group: "root", depth: 0, order: 0 };
  const chat: Route = { key: "chat:1", group: "root", depth: 1, order: 0 };
  assert.deepEqual(slideBetween(pages, chat), { enterFrom: 1, leaveTo: -0.3, enterOnTop: true });
  assert.deepEqual(slideBetween(chat, pages), { enterFrom: -0.3, leaveTo: 1, enterOnTop: false });
});
