import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import { markOf } from "./copiedPicture";
import { desktop } from "./desktop";

/** `uri` is null while the picture has not been read yet (iPhone: it is only read when you tap, because iOS asks you every time). */
export type Copied = { uri: string | null };

const QUALITY = 0.85;
const READ_ON_TAP = Platform.OS === "ios";

async function read(): Promise<string | null> {
  try {
    return (await Clipboard.getImageAsync({ format: "jpeg", jpegQuality: QUALITY }))?.data ?? null;
  } catch {
    return null; // refused, or emptied in the meantime
  }
}

/** Tells when something new is copied while the app is open. Without that signal (a browser) the picture is still looked at on opening the chat. */
function onCopy(changed: () => void): () => void {
  if (desktop) { // coming back from the program you copied it in, or pressing Ctrl+V
    window.addEventListener("focus", changed);
    window.addEventListener("paste", changed);
    return () => { window.removeEventListener("focus", changed); window.removeEventListener("paste", changed); };
  }
  try {
    const subscription = Clipboard.addClipboardListener(changed);
    return () => Clipboard.removeClipboardListener(subscription);
  } catch {
    return () => undefined;
  }
}

/**
 * The picture you copied last on this phone, so a chat can offer to send it. It is looked at when the chat opens, when you come back to
 * the app and when you copy something new; it stays on the phone until you press Send.
 */
export function useCopiedPicture(active: boolean) {
  const [copied, setCopied] = useState<Copied | null>(null);
  const settled = useRef<string | null>(null);
  const turn = useRef(0);

  const look = useCallback(async () => {
    const mine = ++turn.current;
    const has = await Clipboard.hasImageAsync().catch(() => false);
    const uri = has && !READ_ON_TAP ? await read() : null;
    if (mine !== turn.current) return; // something newer was copied, or the chat was closed
    if (!has || (!READ_ON_TAP && (uri === null || markOf(uri) === settled.current))) setCopied(null);
    else setCopied({ uri });
  }, []);

  useEffect(() => {
    if (!active) { setCopied(null); return undefined; }
    void look();
    const stop = onCopy(() => void look());
    const back = AppState.addEventListener("change", (state) => { if (state === "active") void look(); });
    return () => { turn.current++; stop(); back.remove(); };
  }, [active, look]);

  /** The picture itself, read now if it was not read before. */
  const open = useCallback(async (): Promise<string | null> => copied?.uri ?? read(), [copied]);
  /** It was sent or closed: do not offer the same one again. */
  const settle = useCallback((uri: string | null) => { if (uri) settled.current = markOf(uri); setCopied(null); }, []);
  return { copied, open, settle };
}
