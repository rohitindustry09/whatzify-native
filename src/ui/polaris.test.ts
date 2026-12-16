import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { ICON_PATHS } from "./iconPaths.generated";
import { polarisColor, polarisRadius, polarisSpace, polarisText } from "./polaris.generated";

// The generated files are checked against Shopify's packages themselves, so a stale copy is caught.
const require = createRequire(import.meta.url);
const theme = require("@shopify/polaris-tokens").themes["light-mobile"] as Record<string, Record<string, string>>;

const asHex = (rgba: string): string => {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(rgba);
  if (!m) throw new Error("unexpected colour " + rgba);
  return Number(m[4]) === 1 ? "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("").toUpperCase() : rgba;
};

test("the page, surface, text and brand colours are Polaris's", () => {
  assert.equal(polarisColor.bg, asHex(theme.color["color-bg"]!));
  assert.equal(polarisColor.bgSurface, asHex(theme.color["color-bg-surface"]!));
  assert.equal(polarisColor.text, asHex(theme.color["color-text"]!));
  assert.equal(polarisColor.bgFillBrand, asHex(theme.color["color-bg-fill-brand"]!));
  assert.equal(polarisColor.textLink, asHex(theme.color["color-text-link"]!));
  assert.equal(polarisColor.bgFillCritical, asHex(theme.color["color-bg-fill-critical"]!));
});

test("spacing and corner radii are Polaris's, in points", () => {
  assert.equal(polarisSpace.s400, 16);
  assert.equal(polarisSpace.s200, 8);
  assert.equal(polarisRadius.r300, 12);
  assert.equal(polarisRadius.r200, 8);
});

test("the type scale is Polaris's phone scale, not the desktop one", () => {
  assert.equal(polarisText.bodyMd.fontSize, 16); // 13 on desktop
  assert.equal(polarisText.bodyMd.lineHeight, 24);
  assert.equal(polarisText.headingLg.fontSize, 18); // 20 on desktop
  assert.equal(polarisText.bodySm.fontSize, 14);
});

test("every icon has at least one outline and each outline has path data", () => {
  const names = Object.keys(ICON_PATHS);
  assert.ok(names.length >= 55);
  for (const name of names) {
    const paths = ICON_PATHS[name]!;
    assert.ok(paths.length > 0, name);
    for (const p of paths) assert.match(p.d, /^[Mm]/, name);
  }
});

test("the icons the app draws exist", () => {
  const used = ["home", "homeFilled", "chat", "order", "orderFilled", "phone", "menuHorizontal", "magic", "automation", "star", "play", "mobile", "search", "settings",
    "arrowLeft", "chevronRight", "send", "note", "info", "checkCircle", "alertTriangle", "alertDiamond", "person", "lock", "notification", "exit"];
  for (const name of used) assert.ok(ICON_PATHS[name], `missing icon ${name}`);
});
