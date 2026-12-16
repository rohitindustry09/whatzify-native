const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// `npm run preview` sets WZ_PREVIEW=1. The app's entry file then loads preview/PreviewApp.tsx, which shows the real screens with
// sample data in a browser. Without the variable (every real build) this file changes nothing.
if (process.env.WZ_PREVIEW === "1") {
  const resolveDefault = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === "./App" && /[\\/]index\.ts$/.test(context.originModulePath)) {
      return { type: "sourceFile", filePath: path.join(__dirname, "preview", "PreviewApp.tsx") };
    }
    return (resolveDefault ?? context.resolveRequest)(context, moduleName, platform);
  };
}

module.exports = config;
