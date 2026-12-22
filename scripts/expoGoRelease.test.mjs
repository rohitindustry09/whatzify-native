import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { buildRelease, isHermesBytecode, mimeFor, normalisePath, publicConfig, runtimeVersionOf, uuidFromHash } from "./expoGoRelease.mjs";

const bytes = { "_expo/static/js/ios/index-a.hbc": Buffer.from("ios code"), "_expo/static/js/android/index-b.hbc": Buffer.from("android code"), "assets/font1": Buffer.from("font bytes"), "assets/logo": Buffer.from("logo bytes") };
const metadata = {
  version: 0, bundler: "metro",
  fileMetadata: {
    // Windows writes backslashes in this file
    ios: { bundle: "_expo\\static\\js\\ios\\index-a.hbc", assets: [{ path: "assets\\font1", ext: "ttf" }] },
    android: { bundle: "_expo/static/js/android/index-b.hbc", assets: [{ path: "assets/font1", ext: "ttf" }, { path: "assets/logo", ext: "png" }] },
  },
};
const config = {
  name: "Whatzify", slug: "whatzify-native", version: "1.2.3", sdkVersion: "58.0.0", runtimeVersion: { policy: "appVersion" },
  android: { package: "com.example", googleServicesFile: "./google-services.json" }, ios: { supportsTablet: true },
  _internal: { projectRoot: "C:\\Users\\someone" }, extra: { eas: { projectId: "project-1" } },
};
const sha = (buf, alg, enc) => createHash(alg).update(buf).digest(enc);
const readBytes = (p) => { const b = bytes[p]; if (!b) throw new Error("no file " + p); return b; };

test("file types are named the way Expo Go expects", () => {
  assert.equal(mimeFor("ttf"), "font/ttf");
  assert.equal(mimeFor(".png"), "image/png");
  assert.equal(mimeFor("JPG"), "image/jpeg");
  assert.equal(mimeFor("json"), "application/json");
  assert.equal(mimeFor("weird"), "application/octet-stream");
  assert.equal(mimeFor(""), "application/octet-stream");
});

test("paths from a Windows export become plain forward-slash paths", () => {
  assert.equal(normalisePath("assets\\font1"), "assets/font1");
  assert.equal(normalisePath("_expo/static/js/ios/x.hbc"), "_expo/static/js/ios/x.hbc");
});

test("the update id is a valid UUID that depends only on the code, so the same code always has the same id", () => {
  const a = uuidFromHash(sha("ios code", "sha256", "hex"));
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(a, uuidFromHash(sha("ios code", "sha256", "hex")));
  assert.notEqual(a, uuidFromHash(sha("other code", "sha256", "hex")));
});

test("the runtime version follows the app version, as the app's own settings say", () => {
  assert.equal(runtimeVersionOf({ version: "1.2.3", runtimeVersion: { policy: "appVersion" } }), "1.2.3");
  assert.equal(runtimeVersionOf({ version: "1.2.3", runtimeVersion: "fixed-7" }), "fixed-7");
  assert.equal(runtimeVersionOf({ version: "2.0.0" }), "2.0.0");
});

test("private entries never leave the phone project: no Firebase file, no folder path", () => {
  const c = publicConfig(config);
  assert.equal("googleServicesFile" in c.android, false);
  assert.equal("_internal" in c, false);
  assert.equal(c.android.package, "com.example");
  assert.equal(c.name, "Whatzify");
  assert.equal(config.android.googleServicesFile, "./google-services.json", "the original is left alone");
  assert.equal(JSON.stringify(c).includes("someone"), false);
});

test("the release lists every file with its real size-independent fingerprints and a safe path", () => {
  const r = buildRelease({ metadata, config, readBytes, createdAt: "2026-12-22T10:00:00.000Z" });
  assert.equal(r.version, 1);
  assert.equal(r.createdAt, "2026-12-22T10:00:00.000Z");
  assert.equal(r.runtimeVersion, "1.2.3");
  assert.equal(r.sdkVersion, "58.0.0");
  assert.deepEqual(r.eas, { projectId: "project-1" });
  assert.equal(r.expoClient.slug, "whatzify-native");
  assert.equal("googleServicesFile" in r.expoClient.android, false);

  const ios = r.platforms.ios;
  assert.equal(ios.launchAsset.path, "_expo/static/js/ios/index-a.hbc", "backslashes are gone");
  assert.equal(ios.launchAsset.hash, sha(bytes["_expo/static/js/ios/index-a.hbc"], "sha256", "base64url"));
  assert.equal(ios.launchAsset.key, sha(bytes["_expo/static/js/ios/index-a.hbc"], "md5", "hex"));
  assert.equal(ios.launchAsset.contentType, "application/javascript");
  assert.equal(ios.launchAsset.fileExtension, ".bundle");
  assert.equal(ios.id, uuidFromHash(sha(bytes["_expo/static/js/ios/index-a.hbc"], "sha256", "hex")));

  assert.equal(ios.assets.length, 1);
  assert.deepEqual(ios.assets[0], { path: "assets/font1", key: sha(bytes["assets/font1"], "md5", "hex"), hash: sha(bytes["assets/font1"], "sha256", "base64url"), contentType: "font/ttf", fileExtension: ".ttf" });
  assert.equal(r.platforms.android.assets[1].contentType, "image/png");
  assert.notEqual(ios.id, r.platforms.android.id, "each platform has its own id");
});

test("a platform missing from the export stops the release instead of publishing half an app", () => {
  const half = { ...metadata, fileMetadata: { ios: metadata.fileMetadata.ios } };
  assert.throws(() => buildRelease({ metadata: half, config, readBytes, createdAt: "x" }), /android/);
});

test("a file that is listed but missing stops the release", () => {
  assert.throws(() => buildRelease({ metadata, config, readBytes: (p) => { if (p === "assets/logo") throw new Error("no file " + p); return readBytes(p); }, createdAt: "x" }), /assets\/logo/);
});

test("a path that could climb out of the folder stops the release", () => {
  const evil = { ...metadata, fileMetadata: { ...metadata.fileMetadata, ios: { bundle: "../../secret.hbc", assets: [] } } };
  assert.throws(() => buildRelease({ metadata: evil, config, readBytes: () => Buffer.from("x"), createdAt: "x" }), /unsafe/i);
});

test("compiled Hermes bytecode is recognised by its first bytes, plain JavaScript is not", () => {
  assert.equal(isHermesBytecode(Buffer.from("c61fbc03c1031919", "hex")), true);
  assert.equal(isHermesBytecode(Buffer.from("var a=1;")), false);
  assert.equal(isHermesBytecode(Buffer.from("")), false);
  assert.equal(isHermesBytecode(Buffer.from("c61f", "hex")), false, "too short to be a header");
});

test("a release is refused when the code is compiled bytecode: Expo Go only loads plain JavaScript from a server of your own", () => {
  const compiled = { ...bytes, "_expo/static/js/android/index-b.hbc": Buffer.from("c61fbc03c1031919aabbccdd", "hex") };
  assert.throws(() => buildRelease({ metadata, config, readBytes: (p) => compiled[p] ?? readBytes(p), createdAt: "x" }), /bytecode/i);
});
