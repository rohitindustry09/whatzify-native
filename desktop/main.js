const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, net, protocol, safeStorage, screen, session, shell } = require("electron");
const { createAlerts, tokenOf } = require("./lib/alerts");
const { LOOK } = require("./lib/look");
const { menuBar, rightClickMenu, trayMenu } = require("./lib/menus");
const { MIN_SIZE, placeFor } = require("./lib/place");
const { selfTest } = require("./lib/selfTest");
const { ORIGIN, SCHEME, createServe, outsideLink } = require("./lib/serve");
const { createVault } = require("./lib/vault");

const MAC = process.platform === "darwin";
const TESTING = process.argv.includes("--self-test");
const HIDDEN = process.argv.includes("--hidden"); // started with the computer: wait beside the clock
const APP_ID = "in.rentpr.whatzify.desktop";
const LOOK_EVERY_MS = 15_000;
const ALLOWED = new Set(["clipboard-read", "clipboard-sanitized-write", "fullscreen"]);

// Only a copy run from the source code may be pointed somewhere else, for trying it out. The installed app always uses the real ones.
const SERVER = (!app.isPackaged && process.env.WHATZIFY_SERVER) || "https://whatzify.rentpr.in";
const WEB_DIR = app.isPackaged ? path.join(process.resourcesPath, "web") : process.env.WHATZIFY_WEB_DIR || path.join(__dirname, "web");

if (TESTING) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "whatzify-try-"))); // a check never touches the real sign-in
else if (!app.isPackaged && process.env.WHATZIFY_TRY) app.setPath("userData", process.env.WHATZIFY_TRY); // nor does a try-out: it keeps its own in this folder
app.setAppUserModelId(APP_ID); // Windows shows no alerts without it
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let window = null;
let tray = null;
let quitting = false;
const settingsFile = () => path.join(app.getPath("userData"), "window.json");
const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")) ?? {}; } catch { return {}; } };
const saveSettings = (change) => { try { fs.writeFileSync(settingsFile(), JSON.stringify({ ...readSettings(), ...change })); } catch { /* the window opens at its usual place next time */ } };

const callServer = (url, init) => net.fetch(url, { ...init, credentials: "omit", bypassCustomProtocolHandlers: true });

function openWindow() {
  if (!window) createWindow();
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

function openOutside(address) {
  const link = outsideLink(address, SERVER);
  if (link) void shell.openExternal(link);
}

function createWindow() {
  window = new BrowserWindow({
    ...placeFor(readSettings().place, screen.getAllDisplays().map((d) => d.workArea)),
    minWidth: MIN_SIZE.width, minHeight: MIN_SIZE.height, show: false, title: "Whatzify", backgroundColor: "#F1F1F1", autoHideMenuBar: true,
    icon: MAC ? undefined : path.join(__dirname, "icons", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, devTools: !app.isPackaged, spellcheck: MAC },
  });
  const page = window.webContents;
  page.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: "deny" }; });
  page.on("will-navigate", (event) => { if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault(); });
  page.on("dom-ready", () => void page.insertCSS(LOOK));
  page.on("context-menu", (_event, where) => {
    const items = rightClickMenu(where);
    if (items.length > 0) Menu.buildFromTemplate(items).popup({ window });
  });
  page.on("render-process-gone", (_event, details) => { if (details.reason !== "clean-exit" && !quitting) page.reload(); });
  window.once("ready-to-show", () => { if (!TESTING && !HIDDEN) window.show(); });
  window.on("close", (event) => {
    saveSettings({ place: window.getNormalBounds() });
    if (quitting || TESTING) return;
    event.preventDefault(); // closing keeps the app awake, so you still hear about customers
    window.hide();
    if (!MAC && !readSettings().toldAboutTray) {
      saveSettings({ toldAboutTray: true });
      showAlert({ title: "Whatzify is still running", body: "It waits beside the clock to tell you about customers. Right-click its icon to quit." });
    }
  });
  window.on("closed", () => { window = null; });
  void window.loadURL(`${ORIGIN}/`);
}

function showAlert({ title, body }, onClick = openWindow) {
  if (!Notification.isSupported()) return;
  const alert = new Notification({ title, body, icon: MAC ? undefined : path.join(__dirname, "icons", "icon.png") });
  alert.on("click", onClick);
  alert.show();
}

function setUpTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "icons", "tray.png")));
  tray.setToolTip("Whatzify");
  const redraw = () => tray.setContextMenu(Menu.buildFromTemplate(trayMenu({
    startsWithComputer: app.getLoginItemSettings({ args: ["--hidden"] }).openAtLogin,
    onOpen: openWindow,
    onStartWithComputer: (on) => { app.setLoginItemSettings({ openAtLogin: on, args: ["--hidden"] }); redraw(); },
    onQuit: () => app.quit(),
  })));
  redraw();
  tray.on("click", openWindow);
}

function setUpBridge(vault) {
  const fromTheApp = (event) => event.senderFrame?.parent === null && event.senderFrame.url.startsWith(`${ORIGIN}/`);
  for (const [channel, work] of Object.entries({ "vault:get": vault.get, "vault:set": vault.set, "vault:remove": vault.remove })) {
    ipcMain.handle(channel, (event, ...args) => { if (!fromTheApp(event)) throw new Error("Not allowed."); return work(...args); });
  }
}

function setUpAlerts(vault) {
  const alerts = createAlerts({
    token: async () => tokenOf(await vault.get("whatzify.session")),
    enabled: async () => (await vault.get("whatzify.alerts")) !== "off",
    inFront: () => Boolean(window?.isVisible() && window.isFocused()),
    ask: async (route, token) => {
      const answer = await callServer(SERVER + route, { headers: { accept: "application/json", authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(LOOK_EVERY_MS) });
      return { status: answer.status, body: await answer.json().catch(() => null) };
    },
    show: (alert) => showAlert(alert, () => { openWindow(); window?.webContents.send("open-chats"); }),
  });
  void alerts.tick();
  setInterval(() => void alerts.tick(), LOOK_EVERY_MS);
}

async function start() {
  const vault = createVault({ file: path.join(app.getPath("userData"), "vault.json"), safe: safeStorage });
  protocol.handle(SCHEME, createServe({ webDir: WEB_DIR, server: SERVER, fetchServer: callServer }));
  session.defaultSession.setPermissionRequestHandler((_page, permission, answer) => answer(ALLOWED.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_page, permission) => ALLOWED.has(permission));
  session.defaultSession.on("will-download", (event) => event.preventDefault());
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuBar(MAC)));
  setUpBridge(vault);
  createWindow();
  if (TESTING) {
    const fine = await selfTest({ window, canProtect: () => safeStorage.isAsyncEncryptionAvailable(), say: (line) => process.stdout.write(`${line}\n`) });
    app.exit(fine ? 0 : 1);
    return;
  }
  if (!MAC) setUpTray();
  setUpAlerts(vault);
}

if (!TESTING && !app.requestSingleInstanceLock()) app.quit(); // already running: that one comes to the front instead
else {
  app.on("second-instance", openWindow);
  app.on("activate", () => { if (app.isReady()) openWindow(); });
  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => { if (quitting || TESTING) app.quit(); });
  void app.whenReady().then(start);
}
