import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "./api";
import { pairMessage } from "./messages";
import { suggestErrorLine } from "./suggest";
import type { Suggestion } from "./screens/SuggestTray";

/**
 * The sparkle in one open chat. One suggestion is made at a time, the answer is thrown away if you leave the chat or close the tray
 * before it arrives, and nothing is kept: the next time the chat opens there is no suggestion until you ask again.
 */
export function useSuggest(api: Api, token: string, waId: string, onSignedOut: (notice: string) => void) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Suggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false); // set at once, so a second tap in the same moment cannot start a second suggestion
  const turn = useRef(0); // moves on when the tray is closed or the chat changes, so an answer that comes late is ignored
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; turn.current += 1; };
  }, []);

  const close = useCallback(() => { turn.current += 1; running.current = false; setLoading(false); setResult(null); setError(null); }, []);

  const ask = useCallback(() => {
    if (running.current) return;
    running.current = true;
    const mine = ++turn.current;
    setLoading(true); setResult(null); setError(null);
    void api.suggest(token, waId).then((answer) => {
      if (mine !== turn.current || !alive.current) return; // closed or left in the meantime
      running.current = false; setLoading(false);
      if (answer.ok) { setResult(answer.kind === "reply" ? { kind: "reply", text: answer.text } : { kind: "options", options: answer.options }); return; }
      if (answer.reason === "unauthorized") { onSignedOut(pairMessage({ ok: false, reason: "unauthorized" })); return; }
      setError(suggestErrorLine(answer.reason));
    });
  }, [api, token, waId, onSignedOut]);

  return { loading, result, error, ask, close };
}
