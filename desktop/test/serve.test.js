const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { decide, createServe, outsideLink, ORIGIN } = require("../lib/serve");

const SERVER = "https://store.example";
const ask = (address, method = "GET") => decide(address, method, SERVER);

test("the app's own pages come from the installed files", () => {
  assert.deepEqual(ask(`${ORIGIN}/`), { kind: "file", name: "index.html" });
  assert.deepEqual(ask(`${ORIGIN}/index.html`), { kind: "file", name: "index.html" });
  assert.deepEqual(ask(`${ORIGIN}/_expo/static/js/web/index-abc.js`), { kind: "file", name: "_expo/static/js/web/index-abc.js" });
});

test("only the phone routes and customers' files go to the server", () => {
  assert.deepEqual(ask(`${ORIGIN}/api/m/chats?f=all&q=a%20b`), { kind: "server", url: `${SERVER}/api/m/chats?f=all&q=a%20b` });
  assert.deepEqual(ask(`${ORIGIN}/api/m/chats/919800000001/action`, "POST"), { kind: "server", url: `${SERVER}/api/m/chats/919800000001/action` });
  assert.deepEqual(ask(`${ORIGIN}/media/abc123?e=12&s=ff`), { kind: "server", url: `${SERVER}/media/abc123?e=12&s=ff` });
  assert.equal(ask(`${ORIGIN}/api/release/announce`, "POST").kind, "refuse");
  assert.equal(ask(`${ORIGIN}/media/abc123`, "POST").kind, "refuse");
  assert.equal(ask(`${ORIGIN}/api/m/chats`, "DELETE").kind, "refuse");
  assert.equal(ask("whatzify://elsewhere/api/m/chats").kind, "refuse");
  assert.equal(ask("https://evil.example/api/m/chats").kind, "refuse");
});

test("a path can never climb out of the app's folder", () => {
  for (const bad of ["/..%2f..%2fsecret.txt", "/%2e%2e/%2e%2e/secret.txt", "/a%5c..%5c..%5csecret.txt", "/c:%5cwindows%5cwin.ini", "/a%00.js", "/%zz"]) {
    const what = ask(ORIGIN + bad);
    assert.ok(what.kind === "refuse" || (what.kind === "file" && !/\.\.|\\|:/.test(what.name)), `${bad} -> ${JSON.stringify(what)}`);
  }
  assert.equal(ask(`${ORIGIN}/api/m/..%2f..%2fadmin`).kind, "refuse");
});

test("files are served with their type and the page with a strict policy", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wz-serve-"));
  try {
    fs.writeFileSync(path.join(dir, "index.html"), "<p>hello</p>");
    fs.writeFileSync(path.join(dir, "a.js"), "1");
    const serve = createServe({ webDir: dir, server: SERVER, fetchServer: async () => { throw new Error("not for files"); } });
    const page = await serve(new Request(`${ORIGIN}/`));
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    const policy = page.headers.get("content-security-policy");
    assert.match(policy, /default-src 'none'/);
    assert.match(policy, /script-src 'self'(;|$)/);
    assert.equal(await page.text(), "<p>hello</p>");
    assert.match((await serve(new Request(`${ORIGIN}/a.js`))).headers.get("content-type"), /javascript/);
    assert.equal((await serve(new Request(`${ORIGIN}/missing.js`))).status, 404);
    assert.equal((await serve(new Request(`${ORIGIN}/api/other`))).status, 404);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("a server request keeps only the headers it needs, both ways", async () => {
  const seen = [];
  const serve = createServe({
    webDir: "unused", server: SERVER,
    fetchServer: async (url, init) => {
      seen.push({ url, method: init.method, headers: Object.fromEntries(new Headers(init.headers)), body: init.body ? Buffer.from(init.body).toString() : null, redirect: init.redirect });
      return new Response('{"ok":true}', { status: 429, headers: { "content-type": "application/json", "retry-after": "7", "set-cookie": "a=b", "x-secret": "1", "content-encoding": "gzip", "content-length": "999" } });
    },
  });
  const answer = await serve(new Request(`${ORIGIN}/api/m/chats/1/action`, { method: "POST", headers: { authorization: "Bearer t", "content-type": "application/json", "x-other": "no" }, body: '{"a":1}' }));
  assert.deepEqual(seen, [{ url: `${SERVER}/api/m/chats/1/action`, method: "POST", headers: { authorization: "Bearer t", "content-type": "application/json" }, body: '{"a":1}', redirect: "error" }]);
  assert.equal(answer.status, 429);
  assert.equal(answer.headers.get("retry-after"), "7");
  assert.equal(answer.headers.get("x-secret"), null);
  assert.equal(answer.headers.get("content-length"), null); // the body was unpacked on the way, so its packed size would be wrong
  assert.deepEqual(await answer.json(), { ok: true });
});

test("a video can be asked for in parts, and an unreachable server is a network error", async () => {
  const serve = createServe({ webDir: "unused", server: SERVER, fetchServer: async (_url, init) => new Response("bc", { status: 206, headers: { "content-range": "bytes 1-2/9", "content-length": "2", "x-range": new Headers(init.headers).get("range") ?? "" } }) });
  const part = await serve(new Request(`${ORIGIN}/media/v1`, { headers: { range: "bytes=1-2" } }));
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 1-2/9");
  assert.equal(part.headers.get("content-length"), "2");
  const down = createServe({ webDir: "unused", server: SERVER, fetchServer: async () => { throw new Error("offline"); } });
  assert.equal((await down(new Request(`${ORIGIN}/api/m/ping`))).type, "error");
});

test("links open outside the app only when they are safe", () => {
  assert.equal(outsideLink("https://www.thebrasstown.com/a", SERVER), "https://www.thebrasstown.com/a");
  assert.equal(outsideLink(`${ORIGIN}/media/abc?e=1&s=ff`, SERVER), `${SERVER}/media/abc?e=1&s=ff`);
  for (const bad of ["http://plain.example/", "file:///c:/windows/system32/calc.exe", "javascript:alert(1)", "ms-settings:", `${ORIGIN}/api/m/chats`, "nonsense"]) assert.equal(outsideLink(bad, SERVER), null, bad);
});
