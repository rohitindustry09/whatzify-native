const fs = require("node:fs");
const path = require("node:path");

const FIREBASE_FILE = "google-services.json";

/**
 * Points the Android build at google-services.json, but only when the file is there. Without it a build still works,
 * it just cannot receive push notifications. `exists` is passed in so the rule can be tested without touching the disk.
 */
function withFirebase(config, exists) {
  if (!exists(FIREBASE_FILE)) return config;
  return { ...config, android: { ...config.android, googleServicesFile: `./${FIREBASE_FILE}` } };
}

/**
 * Android only installs a build over another when its build number (versionCode) is not lower, so it is worked out from the version
 * instead of being counted by hand: 1.2.0 becomes 10200. Each part may be 0 to 99 (the major part up to 99, so 99.99.99 is 999999).
 * Anything that is not plain dotted numbers gets no number here, rather than a wrong one.
 */
function versionCodeOf(version) {
  if (typeof version !== "string" || !/^\d+(\.\d+){0,2}$/.test(version)) return null;
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  return major > 99 || minor > 99 || patch > 99 ? null : major * 10000 + minor * 100 + patch;
}

function withVersionCode(config) {
  if (config.version === undefined) return config;
  const code = versionCodeOf(config.version);
  // Stopping here is deliberate: a build with no build number would get 1, and Android refuses to install that over a newer app.
  if (code === null) throw new Error(`app.json "version" must look like 1.2.0 (three numbers, each 0 to 99) so Android can order builds, but it is "${String(config.version)}".`);
  return { ...config, android: { ...config.android, versionCode: code } };
}

// Expo reads app.json first and hands it in as `config`.
module.exports = ({ config }) => withVersionCode(withFirebase(config, (name) => fs.existsSync(path.join(__dirname, name))));
module.exports.withFirebase = withFirebase;
module.exports.versionCodeOf = versionCodeOf;
module.exports.withVersionCode = withVersionCode;
