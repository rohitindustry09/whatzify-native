#!/usr/bin/env node
// Makes the Windows and Mac program from the phone app's screens.
//
//   npm run build:desktop                     the installer for the computer you run it on, into desktop/release
//   npm run build:desktop -- --screens        only the screens, into desktop/web (then: npm start inside desktop)
//   npm run build:desktop -- --demo <folder>  the screens with sample data, into <folder>, for trying the program out
//
// A Mac file can only be made on a Mac. GitHub does both: Actions > "Build desktop apps".
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const desktop = path.join(root, "desktop");
const require = createRequire(import.meta.url);
const demoAt = process.argv.indexOf("--demo");
const demo = demoAt > -1;
const DEMO_MARKER = "Meera Iyer"; // a name only the sample data has: the real program must never carry it

const fail = (message) => { console.error(`\n✖ ${message}`); process.exit(1); };
const run = (script, args, options) => spawnSync(process.execPath, [script, ...args], { stdio: ["ignore", "inherit", "inherit"], ...options }).status;

if (demo && !process.argv[demoAt + 1]) fail("--demo needs a folder");
const out = demo ? path.resolve(process.argv[demoAt + 1]) : path.join(desktop, "web");
if (existsSync(out) && readdirSync(out).length > 0 && !existsSync(path.join(out, "_expo"))) fail(`${out} holds something else. Choose another folder.`);
rmSync(out, { recursive: true, force: true });

console.log(`Exporting the screens${demo ? " with sample data" : ""} (about a minute)…`);
const env = { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1", ...(demo ? { WZ_PREVIEW: "1" } : {}) };
if (run(require.resolve("expo/bin/cli"), ["export", "--platform", "web", "--output-dir", out, "--clear"], { cwd: root, env }) !== 0) fail("Expo could not export the screens. The messages above say why.");

const code = path.join(out, "_expo", "static", "js", "web");
const hasSample = readdirSync(code).some((name) => readFileSync(path.join(code, name)).includes(DEMO_MARKER));
if (hasSample !== demo) fail(demo ? "The sample data is missing from this copy." : "The sample data got into the real copy, so nothing was built.");
if (demo || process.argv.includes("--screens")) { console.log(`\n✔ Screens are in ${out}`); process.exit(0); }

const builder = createRequire(path.join(desktop, "package.json")).resolve("electron-builder/cli.js");
if (run(builder, ["--config", "builder.config.js", "--publish", "never"], { cwd: desktop, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } }) !== 0) fail("The installer could not be made. The messages above say why.");
console.log(`\n✔ Done. The installer is in ${path.join(desktop, "release")}`);
