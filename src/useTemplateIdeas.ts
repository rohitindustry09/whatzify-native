import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "./api";
import { pairMessage } from "./messages";
import { ideasErrorLine, rememberShown, type IdeaKind, type TemplateIdea } from "./templateIdeas";

/**
 * The three ideas under one message box. One request runs at a time; an answer that comes after the page was left is thrown away, and a
 * refresh that fails keeps the ideas already on screen.
 */
export function useTemplateIdeas(api: Api, token: string, kind: IdeaKind, current: string, onSignedOut: (notice: string) => void) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ideas, setIdeas] = useState<TemplateIdea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const shown = useRef<string[]>([]);
  const running = useRef(false); // set at once, so a second tap in the same moment cannot start a second request
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const ask = useCallback(() => {
    if (running.current) return;
    running.current = true;
    setOpen(true); setLoading(true); setError(null);
    void api.templateIdeas(token, { kind, current, avoid: shown.current }).then((answer) => {
      running.current = false;
      if (!alive.current) return;
      setLoading(false);
      if (answer.ok) { shown.current = rememberShown(shown.current, answer.ideas); setIdeas(answer.ideas); return; }
      if (answer.reason === "unauthorized") { onSignedOut(pairMessage({ ok: false, reason: "unauthorized" })); return; }
      setError(ideasErrorLine(answer.reason));
    });
  }, [api, token, kind, current, onSignedOut]);

  const close = useCallback(() => setOpen(false), []);
  /** Opens the ideas already written, or asks for the first ones. */
  const show = useCallback(() => { if (ideas.length > 0 || running.current) setOpen(true); else ask(); }, [ideas.length, ask]);
  return { open, loading, ideas, error, ask, show, close };
}
