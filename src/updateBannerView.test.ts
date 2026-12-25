import assert from "node:assert/strict";
import { test } from "node:test";
import { downloadView, downloadedView } from "./updateBannerView";

const MB = 1024 * 1024;
const base = { version: "1.2.4", sizeBytes: 75 * MB, quiet: false };

test("the title never carries the percent, so it cannot grow and wrap as the download moves", () => {
  const titles = [null, 0, 0.05, 0.1, 0.5, 0.99, 1].map((fraction) => downloadView({ ...base, fraction }).title);
  assert.equal(new Set(titles).size, 1);
  assert.equal(titles[0], "Downloading 1.2.4");
});

test("the percent is its own label, empty until the phone knows how far it is", () => {
  assert.equal(downloadView({ ...base, fraction: null }).percent, "");
  assert.equal(downloadView({ ...base, fraction: 0 }).percent, "0%");
  assert.equal(downloadView({ ...base, fraction: 0.05 }).percent, "5%");
  assert.equal(downloadView({ ...base, fraction: 0.376 }).percent, "38%");
  assert.equal(downloadView({ ...base, fraction: 1 }).percent, "100%");
});

test("the size line says how much has arrived, and stays empty when the full size is not known", () => {
  assert.equal(downloadView({ ...base, fraction: 0.5 }).size, "38 of 75 MB");
  assert.equal(downloadView({ ...base, fraction: null }).size, "");
  assert.equal(downloadView({ ...base, fraction: 0.5, sizeBytes: null }).size, "");
});

test("the note says what is happening: connecting, downloading, or waiting on a stalled connection", () => {
  assert.equal(downloadView({ ...base, fraction: null }).note, "Connecting to the server…");
  assert.equal(downloadView({ ...base, fraction: null, quiet: true }).note, "Still connecting…");
  assert.equal(downloadView({ ...base, fraction: 0.4 }).note, "Keep the app open.");
  assert.equal(downloadView({ ...base, fraction: 0.4, quiet: true }).note, "Network is slow…");
});

test("a fraction that is not a number counts as not knowing, never as a made-up percent", () => {
  const view = downloadView({ ...base, fraction: Number.NaN });
  assert.equal(view.percent, "");
  assert.equal(view.size, "");
  assert.equal(view.note, "Connecting to the server…");
});

test("a fraction outside 0 to 1 is held inside it", () => {
  assert.equal(downloadView({ ...base, fraction: 1.4 }).percent, "100%");
  assert.equal(downloadView({ ...base, fraction: -0.2 }).percent, "0%");
});

test("a screen reader is told the full words, while the title stays short enough for a narrow phone", () => {
  const view = downloadView({ ...base, fraction: 0.4 });
  assert.equal(view.label, "Downloading version 1.2.4");
  assert.ok(view.title.length <= 20, view.title);
});

test("every note fits beside what shares its line on a 320 pixel phone, without being cut off", () => {
  const beside = [downloadView({ ...base, fraction: 0.4 }).note, downloadView({ ...base, fraction: 0.4, quiet: true }).note]; // these sit next to the size
  for (const note of beside) assert.ok(note.length <= 20, note + " is " + note.length + " characters");
  const alone = [downloadView({ ...base, fraction: null }).note, downloadView({ ...base, fraction: null, quiet: true }).note]; // nothing beside these
  for (const note of alone) assert.ok(note.length <= 28, note + " is " + note.length + " characters");
});

test("once every byte is here the bar stays full while Android's installer is open, instead of starting again from empty", () => {
  const view = downloadedView({ version: "1.2.5", sizeBytes: 77 * MB });
  assert.equal(view.fraction, 1);
  assert.equal(view.percent, "100%");
  assert.equal(view.title, "Version 1.2.5 downloaded");
  assert.equal(view.size, downloadView({ version: "1.2.5", sizeBytes: 77 * MB, quiet: false, fraction: 1 }).size, "the size does not jump at the end");
  assert.ok(view.note.length <= 20 && view.title.length <= 26, "fits a 320 pixel phone");
  assert.equal(downloadedView({ version: "1.2.5", sizeBytes: null }).size, "");
});
