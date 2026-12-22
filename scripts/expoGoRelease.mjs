// The parts of "export for Expo Go" that can be tested without running Expo: turning Expo's export folder into the release.json the
// server reads (see whatzify/app/services/expoGo.ts for how the server uses it).
import { createHash } from "node:crypto";

const MIME = {
  ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", ico: "image/x-icon",
  json: "application/json", mp3: "audio/mpeg", mp4: "video/mp4", wav: "audio/wav", m4a: "audio/mp4",
};

export const mimeFor = (ext) => MIME[String(ext ?? "").replace(/^\./, "").toLowerCase()] ?? "application/octet-stream";

/** Windows writes backslashes into Expo's file list; the server wants forward slashes. */
export const normalisePath = (p) => String(p).replace(/\\/g, "/");

// Same rule the server applies when it reads the release: plain relative segments only.
const SAFE_PATH = /^[A-Za-z0-9._@~+-]+(?:\/[A-Za-z0-9._@~+-]+)*$/;
function safePath(p) {
  const clean = normalisePath(p);
  if (!SAFE_PATH.test(clean) || clean.split("/").some((seg) => seg === "." || seg === "..")) throw new Error(`The export has an unsafe file path: ${p}`);
  return clean;
}

const digest = (buf, alg, enc) => createHash(alg).update(buf).digest(enc);

/** A valid version-4 style UUID made from a SHA-256 hex string, so the same code always gets the same update id. */
export function uuidFromHash(hex) {
  const h = String(hex).padEnd(32, "0");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Compiled Hermes bytecode starts with this magic number. Plain JavaScript never does. */
const HERMES_MAGIC = Buffer.from("c61fbc03", "hex");
export const isHermesBytecode = (bytes) => bytes.length >= 8 && bytes.subarray(0, 4).equals(HERMES_MAGIC);

/** The runtime version the way the app's own settings define it (policy "appVersion" is the app version). */
export function runtimeVersionOf(config) {
  const rv = config.runtimeVersion;
  if (typeof rv === "string" && rv) return rv;
  if (rv && rv.policy === "sdkVersion") return `exposdk:${config.sdkVersion}`;
  return String(config.version);
}

/** The app's public settings without anything private: the Firebase file entries and the project's folder path. */
export function publicConfig(config) {
  const { _internal, ...rest } = config;
  void _internal;
  for (const platform of ["android", "ios"]) {
    if (rest[platform] && typeof rest[platform] === "object") {
      const { googleServicesFile, ...section } = rest[platform];
      void googleServicesFile;
      rest[platform] = section;
    }
  }
  return rest;
}

function fileEntry(path, bytes, contentType, fileExtension) {
  return { path, key: digest(bytes, "md5", "hex"), hash: digest(bytes, "sha256", "base64url"), contentType, fileExtension };
}

/**
 * @param metadata  the parsed metadata.json that `expo export` writes
 * @param config    the app's public settings (`expo config --type public --json`)
 * @param readBytes (path) => Buffer, reading a file of the export by its forward-slash path
 */
export function buildRelease({ metadata, config, readBytes, createdAt }) {
  if (!config.sdkVersion) throw new Error("The app settings have no sdkVersion");
  const read = (p) => {
    try { return readBytes(p); } catch (error) { throw new Error(`The export lists ${p} but it could not be read: ${error.message}`); }
  };
  const platforms = {};
  for (const platform of ["ios", "android"]) {
    const meta = metadata.fileMetadata?.[platform];
    if (!meta) throw new Error(`The export has no ${platform} build`);
    const bundlePath = safePath(meta.bundle);
    const bundle = read(bundlePath);
    // Since May 2026 Expo Go loads compiled bytecode only from Expo's own update service. From a server of your own it must be plain JavaScript.
    if (isHermesBytecode(bundle)) throw new Error(`The ${platform} code is compiled Hermes bytecode. Expo Go only loads plain JavaScript from your own server: export with --no-bytecode.`);
    platforms[platform] = {
      id: uuidFromHash(digest(bundle, "sha256", "hex")),
      launchAsset: fileEntry(bundlePath, bundle, "application/javascript", ".bundle"),
      assets: (meta.assets ?? []).map((a) => {
        const p = safePath(a.path);
        return fileEntry(p, read(p), mimeFor(a.ext), a.ext ? `.${String(a.ext).replace(/^\./, "")}` : "");
      }),
    };
  }
  return {
    version: 1,
    createdAt,
    runtimeVersion: runtimeVersionOf(config),
    sdkVersion: config.sdkVersion,
    expoClient: publicConfig(config),
    eas: { ...(config.extra?.eas ?? {}) },
    platforms,
  };
}
