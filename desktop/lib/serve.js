const fs = require("node:fs/promises");
const path = require("node:path");

/**
 * The window never talks to the internet itself. It only knows this one address: its pages come from the installed files, and the
 * phone routes and customers' files are fetched from the Whatzify server on its behalf. Everything else is refused.
 */
const SCHEME = "whatzify";
const ORIGIN = `${SCHEME}://app`;

const API = /^\/api\/m\/[A-Za-z0-9/_-]{1,200}$/;
const MEDIA = /^\/media\/[A-Za-z0-9_-]{1,64}$/;
const FILE = /^[A-Za-z0-9@_+./ -]{1,400}$/;
const TO_SERVER = ["accept", "authorization", "content-type", "range"];
const FROM_SERVER = ["accept-ranges", "cache-control", "content-disposition", "content-range", "content-type", "retry-after"];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".map": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf", ".woff2": "font/woff2",
};
const PAGE_POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:", "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

const REFUSE = { kind: "refuse" };

function addressOf(address) {
  try { return new URL(address); } catch { return null; }
}

/** What a request from the window is for: one of the app's files, the server, or nothing it may have. */
function decide(address, method, server) {
  const url = addressOf(address);
  if (!url || url.protocol !== `${SCHEME}:` || url.host !== "app") return REFUSE;
  const reading = method === "GET" || method === "HEAD";
  if (url.pathname.startsWith("/api/")) return API.test(url.pathname) && (reading || method === "POST") ? { kind: "server", url: server + url.pathname + url.search } : REFUSE;
  if (url.pathname.startsWith("/media/")) return MEDIA.test(url.pathname) && reading ? { kind: "server", url: server + url.pathname + url.search } : REFUSE;
  if (!reading) return REFUSE;
  let name;
  try { name = decodeURIComponent(url.pathname).slice(1) || "index.html"; } catch { return REFUSE; }
  return FILE.test(name) && !name.split("/").includes("..") ? { kind: "file", name } : REFUSE;
}

const pick = (headers, names) => Object.fromEntries(names.flatMap((name) => (headers.get(name) === null ? [] : [[name, headers.get(name)]])));

async function serveFile(webDir, name) {
  const type = path.extname(name).toLowerCase();
  try {
    const data = await fs.readFile(path.join(webDir, name));
    const headers = { "content-type": TYPES[type] ?? "application/octet-stream", "x-content-type-options": "nosniff" };
    return new Response(data, { headers: type === ".html" ? { ...headers, "content-security-policy": PAGE_POLICY } : headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

async function askServer(fetchServer, url, request) {
  const body = request.method === "POST" ? Buffer.from(await request.arrayBuffer()) : undefined;
  try {
    const got = await fetchServer(url, { method: request.method, headers: pick(request.headers, TO_SERVER), ...(body?.length ? { body } : {}), redirect: "error", signal: request.signal });
    const names = got.headers.get("content-encoding") ? FROM_SERVER : [...FROM_SERVER, "content-length"]; // an unpacked body no longer has its packed size
    return new Response(got.body, { status: got.status, headers: pick(got.headers, names) });
  } catch {
    return Response.error(); // the page sees what it would see offline
  }
}

/** Answers every request the window makes. `fetchServer` does the real network call. */
function createServe({ webDir, server, fetchServer }) {
  return async (request) => {
    const what = decide(request.url, request.method, server);
    if (what.kind === "file") return serveFile(webDir, what.name);
    if (what.kind === "server") return askServer(fetchServer, what.url, request);
    return new Response("Not found", { status: 404 });
  };
}

/** The address to open in the computer's own browser, or null when it must not be opened. A customer's file opens from the server. */
function outsideLink(address, server) {
  const url = addressOf(address);
  if (!url) return null;
  if (url.protocol === "https:") return url.href;
  return url.protocol === `${SCHEME}:` && url.host === "app" && MEDIA.test(url.pathname) ? server + url.pathname + url.search : null;
}

module.exports = { SCHEME, ORIGIN, decide, createServe, outsideLink };
