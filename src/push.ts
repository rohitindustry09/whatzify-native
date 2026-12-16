/**
 * Push notifications on the phone: ask permission, get this phone's push address and give it to the Whatzify server.
 * The notifications say only that a customer needs the owner. They never carry a customer's name, number or message.
 */
export type NotificationsApi = {
  getPermissionsAsync: () => Promise<{ granted: boolean; canAskAgain?: boolean }>;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  getExpoPushTokenAsync: (options: { projectId: string }) => Promise<{ data: string }>;
  setNotificationChannelAsync: (id: string, channel: { name: string; importance: number }) => Promise<unknown>;
};

export type PushSetup = {
  notifications: NotificationsApi;
  platform: string;
  /** The Expo project this build belongs to. Without it no push address can be made. */
  projectId: string | null;
  /** Android's "high" importance number, so the alert makes a sound. */
  highImportance: number;
};

export type EnablePushResult = "on" | "denied" | "blocked" | "not_set_up" | "no_firebase" | "unavailable" | "offline" | "unauthorized" | "failed";

export const CHANNEL_ID = "default";
const CHANNEL_NAME = "Customer alerts";

const NOTICE: Record<Exclude<EnablePushResult, "on">, string> = {
  denied: "Notifications were not allowed, so none will be sent. You can try again at any time.",
  blocked: "Notifications are blocked for Whatzify. Allow them in your phone's settings, then try again.",
  not_set_up: "Notifications are not switched on in this version of the app yet. They work once the app is built with notifications set up.",
  no_firebase: "This build has no Google push key yet. Put google-services.json in the whatzify-native folder, upload the Firebase key with eas credentials, then make a new build.",
  unavailable: "This phone cannot receive notifications here. A phone without Google services, an emulator or Expo Go cannot.",
  offline: "Cannot reach the server. Check your connection and try again.",
  unauthorized: "This phone is no longer linked. Link it again with a new code.",
  failed: "Could not turn notifications on. Please try again.",
};

/** What Android says when the app was built without google-services.json. Matched loosely, since the wording comes from Google and Expo. */
const MISSING_FIREBASE = /firebaseapp|google-services|fcm-credentials|fcm service|firebase/i;
const looksLikeMissingFirebase = (error: unknown): boolean => error instanceof Error && MISSING_FIREBASE.test(error.message);

/** The sentence to show for a result, or null when it worked. */
export const pushNotice = (result: EnablePushResult): string | null => (result === "on" ? null : NOTICE[result]);

/** Which page a tapped notification opens: the chats, or the update notice on Home. Anything else in the notification's data is ignored. */
export function screenFromData(data: unknown): "chats" | "update" | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const screen = (data as Record<string, unknown>).screen;
  return screen === "chats" || screen === "update" ? screen : null;
}

type Delivered = { ok: true } | { ok: false; reason?: string };

/** Turn notifications on for this phone. `give` hands the push address to the server. */
export async function enablePush(setup: PushSetup, give: (pushToken: string) => Promise<Delivered>): Promise<EnablePushResult> {
  const { notifications, projectId } = setup;
  if (!projectId) return "not_set_up"; // do not ask for a permission that cannot lead anywhere
  let pushToken: string;
  try {
    const current = await notifications.getPermissionsAsync();
    if (!current.granted) {
      if (current.canAskAgain === false) return "blocked";
      if (!(await notifications.requestPermissionsAsync()).granted) return "denied";
    }
    if (setup.platform === "android") await notifications.setNotificationChannelAsync(CHANNEL_ID, { name: CHANNEL_NAME, importance: setup.highImportance });
    pushToken = (await notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (error) {
    return looksLikeMissingFirebase(error) ? "no_firebase" : "unavailable";
  }
  try {
    const result = await give(pushToken);
    if (result.ok) return "on";
    if (result.reason === "unauthorized") return "unauthorized";
    return result.reason === "network" ? "offline" : "failed";
  } catch {
    return "failed";
  }
}
