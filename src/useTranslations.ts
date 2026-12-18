import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "./api";
import { pairMessage } from "./messages";
import { failureOf, tapAction, type TranslationState } from "./translationState";

/**
 * The English versions of messages in one open chat. They live only in this chat's screen, so leaving the chat forgets them and the
 * original wording is all anyone sees the next time it is opened. Nothing is stored, and the server is asked for a message once per open.
 */
export function useTranslations(api: Api, token: string, onSignedOut: (notice: string) => void) {
  const [states, setStates] = useState<Record<string, TranslationState>>({});
  const latest = useRef(states);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const put = useCallback((id: string, next: TranslationState | null) => {
    if (!alive.current) return;
    const copy = { ...latest.current }; // written at once, not inside the state updater, so a second tap in the same moment already sees "loading"
    if (next) copy[id] = next; else delete copy[id];
    latest.current = copy;
    setStates(copy);
  }, []);

  const toggle = useCallback((id: string, text: string) => {
    const now = latest.current[id];
    const tap = tapAction(now);
    if (tap === "ignore") return;
    if (tap === "hide" || tap === "show") {
      if (now?.status === "done") put(id, { ...now, open: tap === "show" });
      return;
    }
    put(id, { status: "loading" });
    void api.translate(token, text).then((result) => {
      if (result.ok) { put(id, { status: "done", text: result.text, from: result.from, open: true }); return; }
      if (result.reason === "unauthorized") { put(id, null); onSignedOut(pairMessage({ ok: false, reason: "unauthorized" })); return; }
      put(id, { status: "error", reason: failureOf(result.reason) });
    });
  }, [api, token, onSignedOut, put]);

  return { states, toggle };
}
