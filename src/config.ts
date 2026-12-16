import { assertSafeBaseUrl } from "./api";

/**
 * The Whatzify server. Expo puts EXPO_PUBLIC_API_URL into the app when it is built, so a development build can point at a computer
 * on your own network (for example http://192.168.1.20:3000). Anything else must be https.
 */
export const API_BASE = assertSafeBaseUrl(process.env.EXPO_PUBLIC_API_URL || "https://whatzify.rentpr.in");
