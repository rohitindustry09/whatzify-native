import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { Api, FailureReason } from "./api";
import { createPulse } from "./pulse";
import { shareAnswer } from "./shareAnswer";

const POLL_MS = 4000; // the same rhythm as the Shopify chats page
const SHARE_MS = 3000; // on a computer the list and a chat are open together: they share one answer

let shared: { api: Api; token: string; ask: () => ReturnType<Api["pulse"]> } | null = null;
const pulseOf = (api: Api, token: string) => {
  if (shared?.api !== api || shared.token !== token) shared = { api, token, ask: shareAnswer(() => api.pulse(token), SHARE_MS) };
  return shared.ask;
};

/**
 * While the app is on screen, ask the server every few seconds whether anything changed and call `onChange` when it did.
 * Checking pauses while the app is in the background (no battery drain) and resumes, with an immediate check, when it returns.
 */
export function usePulse(api: Api, token: string, onChange: () => void, onFailure: (reason: FailureReason) => void): void {
  const change = useRef(onChange);
  const failure = useRef(onFailure);
  change.current = onChange;
  failure.current = onFailure;

  useEffect(() => {
    const pulse = createPulse({
      poll: pulseOf(api, token),
      onChange: () => change.current(),
      onFailure: (reason) => failure.current(reason),
      intervalMs: POLL_MS,
      syncOnFirst: true, // one quiet extra load when a screen opens, so nothing that arrived during the first load is missed
    });
    if (AppState.currentState === "active") pulse.start();
    const subscription = AppState.addEventListener("change", (state) => (state === "active" ? pulse.start() : pulse.stop()));
    return () => {
      subscription.remove();
      pulse.stop();
    };
  }, [api, token]);
}
