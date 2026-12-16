// Tells the Whatzify server that a new build of the phone app exists, so your phone is notified and offers "Download" inside Home.
// Use it for a build made somewhere other than the GitHub workflow (for example an Expo cloud build). The GitHub workflow does this itself.
//
//   MOBILE_RELEASE_TOKEN=<the secret from the server settings> node scripts/announce-release.mjs <version> <file link> [notes]
//
// <version> is the "version" in app.json for that build. <file link> is the build's file on expo.dev (the "artifacts.buildUrl" of
// `eas build:list --json`) or a GitHub release asset API link of this repo. The server refuses any other link.
const [version, url, ...rest] = process.argv.slice(2);
const token = process.env.MOBILE_RELEASE_TOKEN ?? "";
const endpoint = process.env.ANNOUNCE_URL ?? "https://whatzify.rentpr.in/api/release/announce";

if (!version || !url || !token) {
  console.error("Usage: MOBILE_RELEASE_TOKEN=... node scripts/announce-release.mjs <version> <file link> [notes]");
  process.exit(2);
}

const response = await fetch(endpoint, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ version, url, notes: rest.join(" ") }),
}).catch((error) => { console.error("Could not reach the server:", error.message); process.exit(1); });

console.log(response.status, await response.text());
process.exit(response.ok ? 0 : 1);
