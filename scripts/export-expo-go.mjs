#!/usr/bin/env node
// Exports the phone app so Expo Go can open it from your Whatzify server, with no computer running.
//
//   npm run export:expo-go                    the real app, into ../whatzify/public/expo-go      (the site's home address)
//   npm run export:expo-go-demo               the sample-data copy, into ../whatzify/public/expo-go-demo   (the site's /demo address)
//   ... -- --out <folder>                      puts the files somewhere else
//
// Then commit and push the whatzify repository: the server shows the app to Expo Go from those files.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRelease } from "./expoGoRelease.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expoCli = createRequire(import.meta.url).resolve("expo/bin/cli");
const outFlag = process.argv.indexOf("--out");
const demo = process.argv.includes("--demo");
const out = path.resolve(outFlag > -1 ? process.argv[outFlag + 1] ?? "" : path.join(root, "..", "whatzify", "public", demo ? "expo-go-demo" : "expo-go"));
// A name that only the sample-data app contains. It proves the right copy was built: the real app must never carry it, the demo must.
const DEMO_MARKER = "Meera Iyer";
const OURS = ["_expo", "assets", "release.json"];

const fail = (message) => { console.error(`\n✖ ${message}`); process.exit(1); };
const run = (args, options = {}) => spawnSync(process.execPath, [expoCli, ...args], { cwd: root, encoding: "utf8", env: { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1" }, ...options });
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

if (outFlag > -1 && !process.argv[outFlag + 1]) fail("--out needs a folder");
// Never clear a folder that is not ours: it must be empty, missing, or already hold a previous export.
if (existsSync(out) && readdirSync(out).length > 0 && !existsSync(path.join(out, "release.json"))) fail(`${out} is not empty and is not an earlier export. Choose another folder with --out.`);

const work = mkdtempSync(path.join(tmpdir(), "wz-expo-go-"));
try {
  console.log(`Exporting ${demo ? "the sample-data copy of the app" : "the app"} for iPhone and Android (about a minute)…`);
  // Plain JavaScript, not compiled bytecode: since May 2026 Expo Go refuses bytecode from anywhere but Expo's own update service.
  const exportArgs = ["export", "--platform", "ios", "--platform", "android", "--output-dir", work, "--no-bytecode"];
  if (demo) exportArgs.push("--clear"); // the sample-data switch changes what is bundled, so never reuse an earlier build's cache
  const exported = run(exportArgs, { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1", ...(demo ? { WZ_PREVIEW: "1" } : { WZ_PREVIEW: "" }) } });
  if (exported.status !== 0) fail("Expo could not export the app. The messages above say why.");

  const cfg = run(["config", "--type", "public", "--json"]);
  const json = (cfg.stdout ?? "").slice((cfg.stdout ?? "").indexOf("{"));
  let config;
  try { config = JSON.parse(json); } catch { fail("Could not read the app settings from Expo."); }

  const metadata = JSON.parse(readFileSync(path.join(work, "metadata.json"), "utf8"));
  const release = buildRelease({ metadata, config, readBytes: (p) => readFileSync(path.join(work, p)), createdAt: new Date().toISOString() });

  for (const platform of ["ios", "android"]) {
    const hasMarker = readFileSync(path.join(work, release.platforms[platform].launchAsset.path)).includes(DEMO_MARKER);
    if (hasMarker !== demo) fail(demo ? `The ${platform} build does not contain the sample data, so it was not published.` : `The ${platform} build contains the sample data, so it was not published as the real app.`);
  }

  mkdirSync(out, { recursive: true });
  for (const name of OURS) rmSync(path.join(out, name), { recursive: true, force: true });
  cpSync(path.join(work, "_expo"), path.join(out, "_expo"), { recursive: true });
  if (existsSync(path.join(work, "assets"))) cpSync(path.join(work, "assets"), path.join(out, "assets"), { recursive: true });
  writeFileSync(path.join(out, "release.json"), `${JSON.stringify(release, null, 2)}\n`);

  const size = (p) => statSync(path.join(out, p)).size;
  console.log(`\n✔ Exported${demo ? " the sample-data copy," : ""} version ${release.runtimeVersion} (Expo SDK ${release.sdkVersion}) to ${out}`);
  for (const platform of ["ios", "android"]) {
    const p = release.platforms[platform];
    console.log(`  ${platform}: code ${mb(size(p.launchAsset.path))}, ${p.assets.length} assets`);
  }
  console.log(`\nNext: commit and push the whatzify repository. When it has deployed, open Expo Go and enter ${demo ? "your site's address followed by /demo" : "your site's address"}.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
