import assert from "node:assert/strict";
import { test } from "node:test";
import { captionOf, isRiskyFile, kindLabel, noteText, sizeLabel } from "./mediaFormat";

test("the placeholder the server writes is removed, leaving only what the customer typed", () => {
  assert.equal(captionOf("[Customer sent an image]"), "");
  assert.equal(captionOf("[Customer sent an image] is this in stock?"), "is this in stock?");
  assert.equal(captionOf("[Customer sent a voice message]"), "");
  assert.equal(captionOf("[Customer sent a document]   the quote  "), "the quote");
});

test("ordinary text is never changed", () => {
  assert.equal(captionOf("hello there"), "hello there");
  assert.equal(captionOf("I sent [Customer sent an image] earlier"), "I sent [Customer sent an image] earlier");
  assert.equal(captionOf(""), "");
});

test("sizes read the way people expect", () => {
  assert.equal(sizeLabel(0), "");
  assert.equal(sizeLabel(-5), "");
  assert.equal(sizeLabel(512), "512 B");
  assert.equal(sizeLabel(2048), "2 KB");
  assert.equal(sizeLabel(150_000), "146 KB");
  assert.equal(sizeLabel(1_572_864), "1.5 MB");
});

test("each kind has a plain name", () => {
  assert.equal(kindLabel("image"), "Photo");
  assert.equal(kindLabel("video"), "Video");
  assert.equal(kindLabel("audio"), "Voice message");
  assert.equal(kindLabel("document"), "File");
});

test("a file that was not saved says why", () => {
  assert.match(noteText("too_large"), /too large/i);
  assert.match(noteText("failed"), /could not/i);
});

test("programs and scripts are never opened from a chat, however the name is written", () => {
  for (const name of ["setup.apk", "Setup.APK", "run.exe", "a.bat", "x.cmd", "m.msi", "s.sh", "p.ps1", "v.vbs", "j.js", "app.jar", "readme.pdf.exe", "invoice.apk "]) assert.equal(isRiskyFile(name), true, name);
});

test("ordinary files are not blocked", () => {
  for (const name of ["Quote.pdf", "photo.jpg", "notes.docx", "sheet.xlsx", "apkinfo.txt", "script", ""]) assert.equal(isRiskyFile(name), false, name);
  assert.equal(isRiskyFile(null), false);
});
