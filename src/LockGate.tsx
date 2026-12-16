import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { enableLock, shouldLockOnReturn, tryUnlock, type LocalAuth, type TurnOnResult } from "./lock";
import { colors, space } from "./theme";

type Settings = { isEnabled: () => Promise<boolean>; setEnabled: (enabled: boolean) => Promise<void> };
type LockControl = { enabled: boolean; turnOn: () => Promise<TurnOnResult>; turnOff: () => Promise<boolean> };

const LockContext = createContext<LockControl>({ enabled: false, turnOn: async () => "unavailable", turnOff: async () => false });

/** The app lock's switch, for the "This phone" page. */
export const useLock = () => useContext(LockContext);

type Props = { settings: Settings; auth: LocalAuth; onForget: () => void; children: ReactNode };

const NOTE: Record<"cancelled" | "failed" | "unavailable", string> = {
  cancelled: "Whatzify is locked. Unlock to see your chats.",
  failed: "That did not work. Please try again.",
  unavailable: "This phone has no screen lock set up, so it cannot unlock Whatzify.",
};

/** Covers the app with a lock screen while the app lock is on and the phone has not been unlocked. The app underneath keeps its state. */
export function LockGate({ settings, auth, onForget, children }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null); // null: still reading the setting
  const [locked, setLocked] = useState(false);
  const [veiled, setVeiled] = useState(false); // the app is not in front: hide it, so the phone's app-switcher preview never shows customers
  const [note, setNote] = useState<keyof typeof NOTE>("cancelled");
  const hiddenAt = useRef<number | null>(null);
  const prompting = useRef(false);

  useEffect(() => {
    let current = true;
    void settings.isEnabled().then((on) => { if (!current) return; setEnabled(on); setLocked(on); });
    return () => { current = false; };
  }, [settings]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (prompting.current) return; // the phone's own unlock prompt moves the app to the background: that must not lock it again
      setVeiled(state !== "active");
      if (state === "background") hiddenAt.current = Date.now();
      if (state === "active") {
        if (enabled && shouldLockOnReturn(hiddenAt.current, Date.now())) setLocked(true);
        hiddenAt.current = null;
      }
    });
    return () => sub.remove();
  }, [enabled]);

  const unlock = useCallback(async () => {
    if (prompting.current) return; // one prompt at a time
    prompting.current = true;
    try {
      const result = await tryUnlock(auth);
      if (result === "ok") { hiddenAt.current = null; setLocked(false); return; }
      setNote(result);
    } finally {
      prompting.current = false;
      setVeiled(AppState.currentState !== "active"); // changes seen while the prompt was open were ignored: look again
    }
  }, [auth]);

  useEffect(() => {
    if (locked && enabled) void unlock(); // ask straight away, the button is for trying again
  }, [locked, enabled, unlock]);

  const control = useMemo<LockControl>(() => ({
    enabled: enabled === true,
    turnOn: async () => {
      const result = await enableLock(auth, settings);
      if (result === "on") setEnabled(true);
      return result;
    },
    turnOff: async () => {
      try { await settings.setEnabled(false); } catch { return false; }
      setEnabled(false);
      setLocked(false);
      return true;
    },
  }), [auth, settings, enabled]);

  const forget = () => Alert.alert("Unlink this phone?", "This signs the phone out of Whatzify and turns the lock off. You will need a new code from Shopify admin to link it again.", [
    { text: "Cancel", style: "cancel" },
    { text: "Unlink", style: "destructive", onPress: () => { void settings.setEnabled(false).catch(() => undefined).finally(onForget); } },
  ]);

  if (enabled === null) return <View style={styles.cover} />; // reading the setting: show nothing yet, so a locked app never flashes its content
  const covered = enabled && (locked || veiled);
  return (
    <LockContext.Provider value={control}>
      <View style={styles.fill} accessibilityElementsHidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"}>{children}</View>
      {covered ? (
        <View style={styles.cover} accessibilityViewIsModal>
          <Text style={styles.brand}>Whatzify</Text>
          <Text style={styles.title}>Locked</Text>
          <Text style={styles.note} accessibilityLiveRegion="polite">{NOTE[note]}</Text>
          <Pressable onPress={() => void unlock()} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Unlock</Text>
          </Pressable>
          <Pressable onPress={forget} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <Text style={styles.linkText}>Cannot unlock? Unlink this phone</Text>
          </Pressable>
        </View>
      ) : null}
    </LockContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.paper, alignItems: "center", justifyContent: "center", padding: space.l, gap: space.s },
  brand: { color: colors.accent, fontSize: 14, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  title: { color: colors.ink, fontSize: 28, fontWeight: "700" },
  note: { color: colors.muted, fontSize: 15, textAlign: "center", marginBottom: space.m },
  button: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, paddingHorizontal: space.l },
  buttonText: { color: colors.accentInk, fontSize: 16, fontWeight: "700" },
  link: { paddingVertical: 12 },
  linkText: { color: colors.muted, fontSize: 14, textDecorationLine: "underline" },
  pressed: { opacity: 0.7 },
});
