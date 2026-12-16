import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { PushSetup } from "./push";

/** The real phone's notification tools, in the shape src/push.ts uses (tests give it a fake instead). */
export const currentPushSetup = (): PushSetup => ({
  notifications: Notifications,
  platform: Platform.OS,
  projectId: Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null,
  highImportance: Notifications.AndroidImportance.HIGH,
});
