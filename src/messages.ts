import { deviceWords } from "./desktop";
import type { Failure } from "./api";

const SECONDS_PER_MINUTE = 60;

/** What to tell the person when linking the phone did not work. */
export function pairMessage(failure: Failure): string {
  switch (failure.reason) {
    case "invalid_code":
      return "That code did not work. Check it, or make a new one in Shopify admin under Whatzify, Mobile app.";
    case "rate_limited": {
      if (!failure.retryAfterSec) return "Too many tries. Wait a few minutes and try again.";
      const minutes = Math.max(1, Math.ceil(failure.retryAfterSec / SECONDS_PER_MINUTE));
      return `Too many tries. Wait ${minutes} ${minutes === 1 ? "minute" : "minutes"} and try again.`;
    }
    case "network":
      return "Cannot reach the server. Check your internet connection and try again.";
    case "unauthorized":
      return deviceWords("This phone was signed out. Link it again with a new code.");
    case "server":
      return "The server had a problem. Please try again in a moment.";
  }
}
