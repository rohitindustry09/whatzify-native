import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "./api";
import { pairMessage } from "./messages";
import { errorLine } from "./translate";
import { failureOf, nextBatch, setAllOpen, tapAction, type Said, type TranslationState } from "./translationState";

const BATCH = 20; // the most the server takes at once
type States = Record<string, TranslationState>;

/**
 * The English versions of messages in one open chat, one by one or the whole chat at once. They live only in this chat's screen, so leaving
 * the chat forgets them and the original wording is all anyone sees the next time it is opened. Nothing is stored on the phone.
 * While the whole chat is translated, new messages follow by themselves.
 */
export function useTranslations(api: Api, token: string, chat: Said[], onSignedOut: (notice: string) => void, onProblem: (notice: string) => void) {
  const [states, setStates] = useState<States>({});
  const [whole, setWhole] = useState(false);
  const latest = useRef(states);
  const wholeNow = useRef(false);
  const asking = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /** Written at once, not inside the state updater, so a second tap in the same moment already sees "loading". */
  const replace = useCallback((next: States) => {
    if (!alive.current) return;
    latest.current = next;
    setStates(next);
  }, []);
  const put = useCallback((changes: Record<string, TranslationState | null>) => {
    replace(Object.fromEntries(Object.entries({ ...latest.current, ...changes }).filter((entry): entry is [string, TranslationState] => entry[1] !== null)));
  }, [replace]);
  const switchWhole = useCallback((on: boolean) => {
    wholeNow.current = on;
    if (alive.current) setWhole(on);
  }, []);
  const signOut = useCallback(() => onSignedOut(pairMessage({ ok: false, reason: "unauthorized" })), [onSignedOut]);

  const toggle = useCallback((id: string, text: string) => {
    const now = latest.current[id];
    const tap = tapAction(now);
    if (tap === "ignore") return;
    if (tap === "hide" || tap === "show") {
      if (now?.status === "done") put({ [id]: { ...now, open: tap === "show" } });
      return;
    }
    put({ [id]: { status: "loading" } });
    void api.translate(token, text).then((result) => {
      if (result.ok) { put({ [id]: { status: "done", text: result.text, from: result.from, open: true } }); return; }
      if (result.reason === "unauthorized") { put({ [id]: null }); signOut(); return; }
      put({ [id]: { status: "error", reason: failureOf(result.reason) } });
    });
  }, [api, token, signOut, put]);

  const toggleWhole = useCallback(() => {
    const on = !wholeNow.current;
    switchWhole(on);
    replace(setAllOpen(latest.current, on));
  }, [replace, switchWhole]);

  useEffect(() => {
    if (!whole || asking.current) return;
    const batch = nextBatch(chat, latest.current, BATCH);
    if (batch.length === 0) return;
    asking.current = true;
    put(Object.fromEntries(batch.map((m) => [m.id, { status: "loading" } as const])));
    void api.translateMany(token, batch.map((m) => m.text)).then((result) => {
      asking.current = false;
      if (!alive.current) return;
      if (result.ok) {
        put(Object.fromEntries(batch.map((m, i): [string, TranslationState] => {
          const answer = result.results[i];
          return [m.id, answer ? { status: "done", ...answer, open: wholeNow.current && answer.from.toLowerCase() !== "en" } : { status: "error", reason: "unavailable" }];
        })));
        return;
      }
      put(Object.fromEntries(batch.map((m) => [m.id, null])));
      switchWhole(false); // what is already translated stays; the button can be tapped again
      if (result.reason === "unauthorized") signOut(); else onProblem(errorLine(failureOf(result.reason)));
    });
  }, [api, token, chat, whole, states, put, switchWhole, signOut, onProblem]);

  const busy = whole && Object.values(states).some((s) => s.status === "loading");
  return { states, toggle, whole, toggleWhole, busy };
}
