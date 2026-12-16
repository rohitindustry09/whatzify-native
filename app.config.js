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

// Expo reads app.json first and hands it in as `config`.
module.exports = ({ config }) => withFirebase(config, (name) => fs.existsSync(path.join(__dirname, name)));
module.exports.withFirebase = withFirebase;
