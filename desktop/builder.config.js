const { expo } = require("../app.json");

/** How the installers are made. The version is the phone app's own, so all of them always say the same number. */
module.exports = {
  appId: "in.rentpr.whatzify.desktop",
  productName: "Whatzify",
  extraMetadata: { version: expo.version },
  directories: { output: "release", buildResources: "icons" },
  files: ["package.json", "main.js", "preload.js", "lib/**/*.js", "icons/*.png", "!node_modules/**/*"],
  extraResources: [{ from: "web", to: "web" }], // the exported screens
  publish: null, // this only makes files; nothing is sent anywhere
  electronFuses: { // the finished program cannot be turned into a general-purpose one, and only runs its own packed code
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
  },
  win: { target: [{ target: "nsis", arch: ["x64"] }], icon: "icons/icon.png" },
  nsis: { oneClick: true, perMachine: false, shortcutName: "Whatzify", artifactName: "Whatzify-Setup-${version}.${ext}" }, // installs for this Windows user only, so no admin password
  mac: {
    target: [{ target: "dmg", arch: ["universal"] }], // one file for both Apple and Intel Macs
    icon: "icons/icon.png",
    category: "public.app-category.business",
    identity: "-", // signed without an Apple developer account: a Mac asks once before it opens it
    hardenedRuntime: false,
    artifactName: "Whatzify-${version}-mac.${ext}",
  },
};
