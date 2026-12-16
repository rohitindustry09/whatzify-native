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
