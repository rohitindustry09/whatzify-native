import assert from "node:assert/strict";
import { test } from "node:test";
import { isNewerVersion, pickUpdate, type ReleaseInfo } from "./appVersion";

const URL_OK = "https://expo.dev/accounts/ryul_ez/projects/whatzify-native/builds/abc";
const release = (version: string, over: Partial<ReleaseInfo> = {}): ReleaseInfo => ({ version, url: URL_OK, notes: "", ...over });

test("versions compare by number, not as text", () => {
  assert.equal(isNewerVersion("1.2.0", "1.1.9"), true);
  assert.equal(isNewerVersion("1.10.0", "1.9.0"), true);
  assert.equal(isNewerVersion("2", "1.9.9"), true);
  assert.equal(isNewerVersion("1.1.0", "1.1.0"), false);
  assert.equal(isNewerVersion("1.0", "1.0.0"), false);
  assert.equal(isNewerVersion("1.0.0", "1.0.1"), false);
  assert.equal(isNewerVersion("1.0.0.1", "1.0.0"), true);
});

test("a version that is not plain numbers is never called newer", () => {
  for (const bad of ["", "latest", "1.2.0-beta", "1..2", "v1.2", "1.2.x"]) {
    assert.equal(isNewerVersion(bad, "1.0.0"), false, bad);
    assert.equal(isNewerVersion("9.9.9", bad), false, `current ${bad}`);
  }
});

test("nothing is offered when there is nothing new", () => {
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: null, dismissed: [] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.1.0"), dismissed: [] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.2.0", release: release("1.1.0"), dismissed: [] }), null);
});

test("a newer build is offered as a download with its link and notes", () => {
  const offer = pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0", { notes: "Faster" }), dismissed: [] });
  assert.deepEqual(offer, { kind: "download", version: "1.2.0", url: URL_OK, notes: "Faster" });
});

test("a link that is not https is never offered", () => {
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0", { url: "http://expo.dev/x" }), dismissed: [] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0", { url: "javascript:alert(1)" }), dismissed: [] }), null);
});

test("an update already downloaded is offered as a restart", () => {
  assert.deepEqual(pickUpdate({ restartReady: true, current: "1.1.0", release: null, dismissed: [] }), { kind: "restart" });
});

test("a newer build comes before a restart, because a restart cannot cross to a new build", () => {
  const offer = pickUpdate({ restartReady: true, current: "1.1.0", release: release("1.2.0"), dismissed: [] });
  assert.equal(offer?.kind, "download");
});

test("tapping Later hides that notice only: a still newer build or a new restart comes back", () => {
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0"), dismissed: ["download:1.2.0"] }), null);
  assert.equal(pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.3.0"), dismissed: ["download:1.2.0"] })?.kind, "download");
  assert.equal(pickUpdate({ restartReady: true, current: "1.1.0", release: null, dismissed: ["restart"] }), null);
  assert.equal(pickUpdate({ restartReady: true, current: "1.1.0", release: release("1.2.0"), dismissed: ["download:1.2.0"] })?.kind, "restart");
});

test("only links on expo.dev are ever offered, so a wrong entry on the server cannot send you elsewhere", () => {
  const offered = (url: string) => pickUpdate({ restartReady: false, current: "1.1.0", release: release("1.2.0", { url }), dismissed: [] }) !== null;
  assert.equal(offered("https://expo.dev/accounts/ryul_ez/projects/whatzify-native/builds/abc"), true);
  assert.equal(offered("https://expo.dev"), true);
  assert.equal(offered("https://dashboard.expo.dev/x?y=1"), true);
  assert.equal(offered("https://evil.example/app.apk"), false);
  assert.equal(offered("https://expo.dev.evil.example/x"), false);
  assert.equal(offered("https://notexpo.dev/x"), false);
  assert.equal(offered("https://expo.dev@evil.example/x"), false);
  assert.equal(offered("https://evil.example/expo.dev"), false);
  assert.equal(offered("http://expo.dev/x"), false);
});
