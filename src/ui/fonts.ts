import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";

/** Loads the four Inter weights. `ready` turns true once they can be used, or if loading failed (the system font is used then). */
export function useAppFonts(): { ready: boolean } {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  return { ready: loaded || error !== null };
}
