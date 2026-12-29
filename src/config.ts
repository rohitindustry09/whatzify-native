import { assertSafeBaseUrl } from "./api";
import { DESKTOP_ORIGIN, desktop } from "./desktop";

/**
 * The Whatzify server. Expo puts EXPO_PUBLIC_API_URL into the app when it is built, so a development build can point at a computer
 * on your own network (for example http://192.168.1.20:3000). Anything else must be https. In the desktop program every request goes through the program itself.
 */
export const API_BASE = assertSafeBaseUrl(desktop ? DESKTOP_ORIGIN : process.env.EXPO_PUBLIC_API_URL || "https://whatzify.rentpr.in");
