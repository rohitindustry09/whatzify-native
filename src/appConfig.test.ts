import assert from "node:assert/strict";
import { test } from "node:test";

// app.config.js is plain JavaScript that Expo loads, so it is required here instead of imported.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withFirebase } = require("../app.config.js") as { withFirebase: (config: Record<string, unknown>, exists: (name: string) => boolean) => Record<string, unknown> };

const base = { name: "whatzify-native", android: { package: "com.example.app", permissions: ["a"] } };

test("when google-services.json exists the Android build is pointed at it and keeps its other settings", () => {
  const result = withFirebase(base, (name) => name === "google-services.json") as { android: Record<string, unknown> };
  assert.equal(result.android.googleServicesFile, "./google-services.json");
  assert.equal(result.android.package, "com.example.app");
  assert.deepEqual(result.android.permissions, ["a"]);
});

test("when the file is missing the config is left alone, so a build still works (without notifications)", () => {
  const result = withFirebase(base, () => false);
  assert.deepEqual(result, base);
  assert.equal("googleServicesFile" in (result.android as object), false);
});

test("the settings that came in are never changed", () => {
  const before = JSON.stringify(base);
  withFirebase(base, () => true);
  assert.equal(JSON.stringify(base), before);
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { versionCodeOf, withVersionCode } = require("../app.config.js") as {
  versionCodeOf: (version: unknown) => number | null;
  withVersionCode: (config: Record<string, unknown>) => Record<string, unknown>;
};

test("the Android build number grows with the version, so a newer version always installs over an older one", () => {
  assert.equal(versionCodeOf("1.2.0"), 10200);
  assert.equal(versionCodeOf("1.1.0"), 10100);
  assert.equal(versionCodeOf("2.0.0"), 20000);
  assert.equal((versionCodeOf("1.10.0") ?? 0) > (versionCodeOf("1.9.9") ?? 0), true);
  assert.equal((versionCodeOf("1.2.1") ?? 0) > (versionCodeOf("1.2.0") ?? 0), true);
  assert.equal(versionCodeOf("1.2"), 10200);
});

test("a version that is not plain numbers gets no build number, and so cannot produce a wrong one", () => {
  for (const bad of ["", "latest", "1.2.0-beta", "1..2", undefined, 5, null, "1.100.0", "100.0.0"]) assert.equal(versionCodeOf(bad), null, String(bad));
});

test("the build number is added to the Android settings and nothing else changes", () => {
  const result = withVersionCode({ ...base, version: "1.2.0" }) as { android: Record<string, unknown>; version: string };
  assert.equal(result.android.versionCode, 10200);
  assert.equal(result.android.package, "com.example.app");
  assert.equal(result.version, "1.2.0");
  assert.equal("versionCode" in base.android, false);
});

test("a version that cannot become a build number stops the build loudly instead of getting a wrong number", () => {
  for (const version of ["next", "1.2.0.1", "1.100.0", "1.2.0-beta", "", "v1.2"]) assert.throws(() => withVersionCode({ ...base, version }), /version/i, version);
});

test("with no version at all the config is left alone", () => {
  assert.deepEqual(withVersionCode(base), base);
});
