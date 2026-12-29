import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "./api";
import { nextLimit, PAGE, type PickChat } from "./resumeExcept";

const DEBOUNCE_MS = 300;
type State = { chats: PickChat[]; total: number; query: string; limit: number };
export type PickList = {
  chats: PickChat[]; total: number;
  /** The search the chats on screen belong to. */
  query: string;
  /** Nothing to show yet, or the last request failed. */
  status: "loading" | "ready" | "offline" | "problem";
  /** A newer search or a longer list is on its way. */
  waiting: boolean;
  more: () => void; retry: () => void;
};

/** The store's chats for a popup you pick from: searched as you type, and longer each time you reach the end. The chats on screen stay until the new ones arrive. */
export function usePickList(api: Api, token: string, typed: string, active: boolean, onSignedOut: () => void): PickList {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State | null>(null);
  const [status, setStatus] = useState<PickList["status"]>("loading");
  const [waiting, setWaiting] = useState(false);
  const latest = useRef(0); // only the newest request may change the screen
  const signedOut = useRef(onSignedOut);
  signedOut.current = onSignedOut;

  useEffect(() => {
    const t = setTimeout(() => setQuery(typed.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [typed]);

  const load = useCallback(async (limit: number) => {
    const mine = ++latest.current;
    setWaiting(true);
    const r = await api.chats(token, "all", query, limit);
    if (mine !== latest.current) return;
    setWaiting(false);
    if (r.ok) { setState({ chats: r.chats, total: r.total, query, limit }); setStatus("ready"); return; }
    if (r.reason === "unauthorized") { signedOut.current(); return; }
    setStatus(r.reason === "network" ? "offline" : "problem");
  }, [api, token, query]);

  useEffect(() => {
    if (!active) return;
    void load(PAGE);
    return () => { latest.current++; };
  }, [active, load]);

  const more = () => {
    if (waiting || state === null || state.query !== query) return;
    const next = nextLimit(state.limit, state.chats.length, state.total);
    if (next !== null) void load(next);
  };
  return {
    chats: state?.chats ?? [], total: state?.total ?? 0, query: state?.query ?? "", status, waiting, more,
    retry: () => { if (state === null) setStatus("loading"); void load(state?.query === query ? state.limit : PAGE); },
  };
}
