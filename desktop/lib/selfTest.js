const WAIT_MS = 40_000;
const STEP_MS = 500;

/**
 * `Whatzify --self-test` opens the app out of sight, checks that its page really draws, prints what it found and quits.
 * The build on GitHub runs it, so a Mac or Windows file that cannot start is never handed out.
 */
async function selfTest({ window, canProtect, say }) {
  const inPage = (code) => window.webContents.executeJavaScript(code, true);
  const until = Date.now() + WAIT_MS;
  let words = "";
  while (Date.now() < until && !/pairing code/i.test(words)) {
    await new Promise((resolve) => setTimeout(resolve, STEP_MS));
    words = await inPage("document.body.innerText").catch(() => "");
  }
  const result = {
    page: /pairing code/i.test(words),
    bridge: await inPage("typeof whatzifyDesktop === 'object' && typeof require === 'undefined'").catch(() => false),
    server: await inPage("fetch('/api/m/ping').then((r) => r.status, () => 0)").catch(() => 0), // 401 is right: reached, and not signed in
    canProtectSignIn: await Promise.race([canProtect(), new Promise((resolve) => setTimeout(resolve, 5_000, "no answer"))]).catch(() => false),
  };
  say(`self-test ${JSON.stringify(result)}`);
  return result.page && result.bridge;
}

module.exports = { selfTest };
