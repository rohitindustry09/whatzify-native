// Builds every app icon from assets/brand/whatzify-robot.webp (a dark robot on a white page).
// Run with: npm run gen:icons
//
// The robot's darkness becomes transparency, so the same drawing can be used three ways:
//   icon.png                    robot on white, for the launcher icon and the store-free install
//   android-icon-foreground.png robot on transparent, drawn over the white adaptive background
//   android-icon-monochrome.png the same shape, tinted by Android's themed icons
//   notification-icon.png       white silhouette on transparent, the only kind Android allows in the status bar
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = resolve(root, "assets/brand/whatzify-robot.webp");
const OUT = resolve(root, "assets");
const INK = { r: 26, g: 26, b: 26 }; // the robot's own near-black
const WHITE = { r: 255, g: 255, b: 255 };
const DARKEST = 26; // luminance of the robot's ink; maps to fully opaque

/** Luminance of each pixel becomes alpha: ink is opaque, white paper is transparent. */
async function loadMask() {
  const { data, info } = await sharp(SOURCE).flatten({ background: "#ffffff" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const alpha = Buffer.alloc(info.width * info.height);
  let minX = info.width, minY = info.height, maxX = 0, maxY = 0;
  for (let i = 0; i < alpha.length; i += 1) {
    const a = Math.max(0, Math.min(255, Math.round(((255 - data[i * info.channels]) * 255) / (255 - DARKEST))));
    alpha[i] = a;
    if (a > 24) {
      const x = i % info.width;
      const y = Math.floor(i / info.width);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { alpha, width: info.width, height: info.height, box: { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 } };
}

/** The robot, cropped tight, in one flat colour with its alpha mask. */
async function glyph(mask, colour, fit) {
  const rgba = Buffer.alloc(mask.width * mask.height * 4);
  for (let i = 0; i < mask.alpha.length; i += 1) {
    rgba[i * 4] = colour.r;
    rgba[i * 4 + 1] = colour.g;
    rgba[i * 4 + 2] = colour.b;
    rgba[i * 4 + 3] = mask.alpha[i];
  }
  return sharp(rgba, { raw: { width: mask.width, height: mask.height, channels: 4 } })
    .extract(mask.box)
    .resize({ width: fit, height: fit, fit: "inside" })
    .png()
    .toBuffer();
}

/** Centres `glyphPng` on a square canvas, transparent unless `background` is given. */
async function place(glyphPng, size, background) {
  const base = sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } });
  return base.composite([{ input: glyphPng, gravity: "centre" }]).png().toBuffer();
}

async function write(name, buffer) {
  await sharp(buffer).toFile(resolve(OUT, name));
  console.log("wrote", name);
}

await mkdir(OUT, { recursive: true });
const mask = await loadMask();

const SIZE = 1024;
const launcher = await glyph(mask, INK, Math.round(SIZE * 0.74));
await write("icon.png", await place(launcher, SIZE, { ...WHITE, alpha: 1 }));

// Android's adaptive icon crops to a circle or squircle: keep the art inside the middle 61% of the canvas.
const adaptive = await glyph(mask, INK, Math.round(SIZE * 0.56));
await write("android-icon-foreground.png", await place(adaptive, SIZE));
await write("android-icon-monochrome.png", await place(await glyph(mask, { r: 0, g: 0, b: 0 }, Math.round(SIZE * 0.56)), SIZE));

// Status-bar icon: white shape, transparent elsewhere, drawn at the 96px Android expects.
await write("notification-icon.png", await place(await glyph(mask, WHITE, 84), 96));

await write("splash-icon.png", await place(await glyph(mask, INK, 560), 640));
await write("favicon.png", await place(await glyph(mask, INK, 40), 48, { ...WHITE, alpha: 1 }));

// The Windows and Mac program (desktop/). The builder makes the .ico and .icns from icon.png; tray.png sits beside the clock on Windows.
const DESKTOP = resolve(root, "desktop/icons");
await mkdir(DESKTOP, { recursive: true });
/** A white square with round corners, the way program icons look on a computer; `inset` leaves the room a Mac expects around it. */
async function tile(size, inset, art) {
  const side = size - inset * 2;
  const card = Buffer.from(`<svg width="${size}" height="${size}"><rect x="${inset}" y="${inset}" width="${side}" height="${side}" rx="${Math.round(side * 0.22)}" fill="#fff"/></svg>`);
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: card }, { input: await glyph(mask, INK, Math.round(side * art)), gravity: "centre" }]).png().toBuffer();
}
for (const [name, buffer] of [["icon.png", await tile(1024, 88, 0.76)], ["tray.png", await tile(64, 0, 0.84)]]) {
  await sharp(buffer).toFile(resolve(DESKTOP, name));
  console.log("wrote desktop", name);
}
