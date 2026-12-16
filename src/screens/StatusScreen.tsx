import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { Api } from "../api";
import { useLock } from "../LockGate";
import { enablePush, pushNotice } from "../push";
import { currentPushSetup } from "../pushSetup";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { colors, space } from "../theme";

type Props = {
  session: Session;
  api: Api;
  /** The server no longer knows this phone: go back to the pairing screen with this message. */
  onSignedOut: (notice: string) => void;
  /** Sign out here. Resolves true when the server confirmed it too. */
  onUnlink: () => Promise<boolean>;
  /** Back to the More page. */
  onBack: () => void;
};

type Check = { state: "checking" } | { state: "ok"; shop: string; deviceName: string } | { state: "offline" } | { state: "problem" };

export function StatusScreen({ session, api, onSignedOut, onUnlink, onBack }: Props) {
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [leaving, setLeaving] = useState(false);
  const lock = useLock();
  const [lockBusy, setLockBusy] = useState(false);
  const [pushOn, setPushOn] = useState<boolean | null>(null); // null: not known yet
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    void api.push(session.token).then((result) => { if (mounted.current && result.ok) setPushOn(result.enabled); }); // a failed read leaves the switch unknown, not wrong
  }, [api, session.token]);

  // Only the newest check may change the screen: a slow earlier one, or one that finishes after leaving, is ignored.
  const latest = useRef(0);

  const run = useCallback(async () => {
    const mine = ++latest.current;
    setCheck({ state: "checking" });
    const result = await api.ping(session.token);
    if (mine !== latest.current) return;
    if (result.ok) setCheck({ state: "ok", shop: result.shop, deviceName: result.deviceName });
    else if (result.reason === "unauthorized") onSignedOut(pairMessage(result));
    else setCheck({ state: result.reason === "network" ? "offline" : "problem" }); // a flaky connection never signs the phone out
  }, [api, session.token, onSignedOut]);

  useEffect(() => {
    void run();
    return () => { latest.current++; };
  }, [run]);

  const startUnlink = async () => {
    latest.current++; // a check still on its way must not override this
    setLeaving(true);
    try {
      const confirmed = await onUnlink();
      if (!confirmed) Alert.alert("Unlinked on this phone", "The server could not be reached. In Shopify admin, open Whatzify, then Mobile app, and sign this phone out there too.");
    } catch {
      setLeaving(false);
      Alert.alert("Could not unlink", "This phone could not remove its sign-in. Please try again.");
    }
  };

  const toggleLock = async () => {
    if (lockBusy) return;
    setLockBusy(true);
    try {
      if (lock.enabled) {
        if (!(await lock.turnOff())) Alert.alert("Could not turn the lock off", "Please try again.");
        return;
      }
      const result = await lock.turnOn();
      if (result === "unavailable") Alert.alert("No screen lock on this phone", "Set a fingerprint, face or PIN in your phone's settings first, then turn this on.");
      else if (result === "failed") Alert.alert("Could not turn the lock on", "The unlock did not work. Please try again.");
    } finally {
      setLockBusy(false);
    }
  };

  const togglePush = async () => {
    if (pushBusy || pushOn === null) return;
    setPushBusy(true);
    setPushNote(null);
    try {
      if (pushOn) {
        const off = await api.pushSet(session.token, null);
        if (mounted.current) { if (off.ok) setPushOn(false); else setPushNote("Could not turn notifications off. Please try again."); }
        return;
      }
      const result = await enablePush(currentPushSetup(), (pushToken) => api.pushSet(session.token, pushToken));
      if (!mounted.current) return;
      if (result === "on") setPushOn(true);
      else if (result === "unauthorized") onSignedOut(pushNotice(result) ?? "");
      else setPushNote(pushNotice(result));
    } finally {
      if (mounted.current) setPushBusy(false);
    }
  };

  const unlink = () =>
    Alert.alert("Unlink this phone?", "You will need a new code from Shopify admin to link it again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Unlink", style: "destructive", onPress: () => void startUnlink() },
    ]);

  const status = {
    checking: { text: "Checking the connection", tone: colors.muted, back: colors.paper },
    ok: { text: "Connected", tone: colors.accent, back: colors.okSoft },
    offline: { text: "Cannot reach the server. This phone is still linked.", tone: colors.ink, back: colors.warnSoft },
    problem: { text: "The server had a problem. This phone is still linked.", tone: colors.ink, back: colors.warnSoft },
  }[check.state];

  return (
    <View style={styles.fill}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Text style={styles.backText}>‹ More</Text>
      </Pressable>
      <Text style={styles.brand}>Whatzify</Text>
      <Text style={styles.title}>This phone is linked</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Store</Text>
        <Text style={styles.value}>{session.shop}</Text>
        <Text style={styles.label}>This phone</Text>
        <Text style={styles.value}>{check.state === "ok" ? check.deviceName : session.deviceName}</Text>
        <View style={[styles.status, { backgroundColor: status.back }]} accessibilityLiveRegion="polite">
          {check.state === "checking" ? <ActivityIndicator color={colors.muted} /> : null}
          <Text style={[styles.statusText, { color: status.tone }]}>{status.text}</Text>
        </View>
        {check.state === "offline" || check.state === "problem" ? (
          <Pressable onPress={() => void run()} accessibilityRole="button" style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
            <Text style={styles.secondaryText}>Try again</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable onPress={() => void toggleLock()} disabled={lockBusy} accessibilityRole="switch" accessibilityState={{ checked: lock.enabled, disabled: lockBusy }} style={({ pressed }) => [styles.card, styles.lockRow, pressed && styles.pressed]}>
        <View style={styles.lockText}>
          <Text style={styles.value}>App lock</Text>
          <Text style={styles.lockHint}>{lock.enabled ? "On. Whatzify asks for your fingerprint, face or PIN when you open it." : "Off. Turn on to ask for your fingerprint, face or PIN when you open Whatzify."}</Text>
        </View>
        <Text style={[styles.lockState, lock.enabled && styles.lockOn]}>{lockBusy ? "…" : lock.enabled ? "On" : "Off"}</Text>
      </Pressable>

      <Pressable onPress={() => void togglePush()} disabled={pushBusy || pushOn === null} accessibilityRole="switch" accessibilityState={{ checked: pushOn === true, disabled: pushBusy || pushOn === null }} style={({ pressed }) => [styles.card, styles.lockRow, pressed && styles.pressed]}>
        <View style={styles.lockText}>
          <Text style={styles.value}>Notifications</Text>
          <Text style={styles.lockHint}>{pushOn ? "On. You are told when a customer needs a person. The alert never shows the customer's name or message." : "Off. Turn on to be told when a customer needs a person."}</Text>
          {pushNote ? <Text style={styles.pushNote} accessibilityLiveRegion="polite">{pushNote}</Text> : null}
        </View>
        <Text style={[styles.lockState, pushOn && styles.lockOn]}>{pushBusy || pushOn === null ? "…" : pushOn ? "On" : "Off"}</Text>
      </Pressable>

      <Text style={styles.note}>Your chats, orders and WhatsApp status update here within a few seconds of changing in Shopify. All eight pages are here.</Text>

      <Pressable onPress={unlink} disabled={leaving} accessibilityRole="button" accessibilityState={{ disabled: leaving }} style={({ pressed }) => [styles.danger, pressed && styles.pressed]}>
        <Text style={styles.dangerText}>{leaving ? "Unlinking" : "Unlink this phone"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper, padding: space.l, gap: space.s, justifyContent: "center" },
  back: { alignSelf: "flex-start", paddingVertical: 10, paddingRight: space.m },
  backText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  brand: { color: colors.accent, fontSize: 14, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  title: { color: colors.ink, fontSize: 28, fontWeight: "700", marginBottom: space.s },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: space.m, gap: 4 },
  label: { color: colors.muted, fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 1, marginTop: space.s },
  value: { color: colors.ink, fontSize: 17 },
  status: { flexDirection: "row", alignItems: "center", gap: space.s, borderRadius: 10, padding: space.m, marginTop: space.m },
  statusText: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
  secondary: { alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: space.m, borderRadius: 10, borderColor: colors.line, borderWidth: 1, marginTop: space.s },
  secondaryText: { color: colors.ink, fontWeight: "600" },
  lockRow: { flexDirection: "row", alignItems: "center", gap: space.m, marginTop: space.s },
  lockText: { flex: 1, gap: 2 },
  lockHint: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  pushNote: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: 4 },
  lockState: { color: colors.muted, fontSize: 15, fontWeight: "700" },
  lockOn: { color: colors.accent },
  note: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: space.m },
  danger: { borderColor: colors.danger, borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: space.l },
  dangerText: { color: colors.danger, fontSize: 15, fontWeight: "700" },
  pressed: { opacity: 0.7 },
});
