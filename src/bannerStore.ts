import { createBannerMemory } from "./bannerMemory";
import { secureStore } from "./secureStore";

/** The app's one banner memory, kept in the phone's secure storage. */
export const bannerMemory = createBannerMemory({
  getItemAsync: async (key) => secureStore.getItemAsync(key), // async, so a phone (or the browser preview) without it fails quietly
  setItemAsync: async (key, value) => secureStore.setItemAsync(key, value),
  deleteItemAsync: async (key) => secureStore.deleteItemAsync(key),
});
