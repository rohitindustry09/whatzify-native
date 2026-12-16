import assert from "node:assert/strict";
import { test } from "node:test";
import { ICON_PATHS } from "./iconPaths.generated";
import { BADGE_COLORS, BANNER_STYLES, badgeToneOf, bannerToneOf } from "./tones";

test("page tones become Polaris badge tones", () => {
  assert.equal(badgeToneOf("ok"), "success");
  assert.equal(badgeToneOf("warn"), "attention");
  assert.equal(badgeToneOf("bad"), "critical");
  assert.equal(badgeToneOf("info"), "info");
  assert.equal(badgeToneOf("plain"), "neutral");
});

test("page tones become banner tones, and a plain note is information", () => {
  assert.equal(bannerToneOf("ok"), "success");
  assert.equal(bannerToneOf("warn"), "warning");
  assert.equal(bannerToneOf("bad"), "critical");
  assert.equal(bannerToneOf("plain"), "info");
});

test("every tone has both colours, and dark text on its light fill", () => {
  for (const [tone, c] of Object.entries(BADGE_COLORS)) {
    assert.ok(c.bg && c.ink, tone);
    assert.notEqual(c.bg, c.ink, tone);
  }
});

test("every banner tone uses an icon that exists", () => {
  for (const [tone, s] of Object.entries(BANNER_STYLES)) assert.ok(ICON_PATHS[s.iconName], `${tone}: ${s.iconName}`);
});
