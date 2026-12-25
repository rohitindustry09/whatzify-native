import * as SecureStore from "expo-secure-store";
import { createBannerMemory } from "./bannerMemory";

/** The app's one banner memory, kept in the phone's secure storage. */
export const bannerMemory = createBannerMemory({
  getItemAsync: async (key) => SecureStore.getItemAsync(key), // async, so a phone (or the browser preview) without it fails quietly
  setItemAsync: async (key, value) => SecureStore.setItemAsync(key, value),
  deleteItemAsync: async (key) => SecureStore.deleteItemAsync(key),
});
