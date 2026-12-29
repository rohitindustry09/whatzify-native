# Whatzify for Windows and Mac

A small Electron program that shows the phone app's screens in a desktop window. The screens are not copied: they are exported from `../src` each time, so a change to the phone app is also a change here.

## Make the installers

- **Both, on GitHub:** Actions > "Build desktop apps" > Run workflow. The files end up on this repo's private Releases page. A Mac file can only be made on a Mac, so this is the way to get one without owning a Mac.
- **For the computer you are on:** `npm ci`, `npm ci --prefix desktop`, then `npm run build:desktop`. The file is in `desktop/release`.

The version is the one in `app.json`.

## Installing

Neither file is signed with a paid certificate, so each computer asks once.

- **Windows:** if "Windows protected your PC" appears, choose More info, then Run anyway.
- **Mac:** drag Whatzify into Applications and open it. Then System Settings > Privacy & Security > Open Anyway.

Link it like a phone: Shopify admin > Whatzify > Mobile app > Show a pairing code.

## How it is put together

| File | What it does |
|---|---|
| `main.js` | The window, the icon beside the clock, and what happens when the window is closed (it keeps running) |
| `preload.js` | The only things the screens may ask of the computer |
| `lib/serve.js` | The window's only address, `whatzify://app`: its own files, plus `/api/m/…` and `/media/…` passed on to the server. Everything else is refused |
| `lib/vault.js` | The sign-in, encrypted by Windows or the Mac Keychain |
| `lib/alerts.js` | Looks for customers who need a person every 15 seconds, also with the window closed. An alert never carries a customer's name or words |
| `lib/selfTest.js` | `Whatzify --self-test`: the build uses it to check that the finished program really starts |

In the screens, `src/desktop.ts` tells whether they run here (`desktop`), and `src/screens/WideLayout.tsx` is the layout for a wide window.

## Trying it without your store

```
npm run build:desktop -- --demo <folder>
cd desktop
WHATZIFY_TRY=<another folder> WHATZIFY_WEB_DIR=<folder> npx electron .
```

That shows sample data and keeps its own settings, away from the real sign-in. These two names only work when run from the source code; the installed program ignores them.

There is no automatic update yet: install the next version over the old one, and the sign-in stays.
