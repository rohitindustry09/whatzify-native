import * as SecureStore from "expo-secure-store";
import { desktop } from "./desktop";
import type { SecureStorage } from "./session";

/** Where the sign-in lives: the phone's Keychain or Keystore, or the computer's own protection in the desktop program. */
export const secureStore: SecureStorage = desktop?.storage ?? SecureStore;
