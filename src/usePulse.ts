import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { Api, FailureReason } from "./api";
import { createPulse } from "./pulse";

const POLL_MS = 4000; // the same rhythm as the Shopify chats page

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
      poll: () => api.pulse(token),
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
