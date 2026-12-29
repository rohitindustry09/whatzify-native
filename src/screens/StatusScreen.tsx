import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Banner, Button, Card, CardTitle, SwitchRow, Text, color, space, dialog } from "../ui";
import type { Api } from "../api";
import { createDesktopAlerts, desktop, deviceWords } from "../desktop";
import { useLock } from "../LockGate";
import { installedVersion } from "../useAppUpdate";
import { enablePush, pushNotice } from "../push";
import { currentPushSetup } from "../pushSetup";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { Header } from "./parts";
import { dockPad } from "./dock";

type Props = {
  session: Session;
  api: Api;
  /** The server no longer knows this phone: go back to the pairing screen with this message. */
  onSignedOut: (notice: string) => void;
  /** Sign out here. Resolves true when the server confirmed it too. */
  onUnlink: () => Promise<boolean>;
  /** Back to the More page. */
  onBack?: () => void;
};

const computerAlerts = desktop ? createDesktopAlerts(desktop.storage) : null; // a computer looks for customers itself, so it needs no push address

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
    if (computerAlerts) { void computerAlerts.isOn().then((on) => { if (mounted.current) setPushOn(on); }, () => undefined); return; }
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
      if (!confirmed) dialog(deviceWords("Unlinked on this phone"), deviceWords("The server could not be reached. In Shopify admin, open Whatzify, then Mobile app, and sign this phone out there too."));
    } catch {
      setLeaving(false);
      dialog("Could not unlink", deviceWords("This phone could not remove its sign-in. Please try again."));
    }
  };

  const toggleLock = async () => {
    if (lockBusy) return;
    setLockBusy(true);
    try {
      if (lock.enabled) {
        if (!(await lock.turnOff())) dialog("Could not turn the lock off", "Please try again.");
        return;
      }
      const result = await lock.turnOn();
      if (result === "unavailable") dialog("No screen lock on this phone", "Set a fingerprint, face or PIN in your phone's settings first, then turn this on.");
      else if (result === "failed") dialog("Could not turn the lock on", "The unlock did not work. Please try again.");
    } finally {
      setLockBusy(false);
    }
  };

  const togglePush = async () => {
    if (pushBusy || pushOn === null) return;
    setPushBusy(true);
    setPushNote(null);
    try {
      if (computerAlerts) {
        await computerAlerts.set(!pushOn);
        if (mounted.current) setPushOn(!pushOn);
        return;
      }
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
    } catch {
      if (mounted.current) setPushNote("Could not change this. Please try again.");
    } finally {
      if (mounted.current) setPushBusy(false);
    }
  };

  const unlink = () =>
    dialog(deviceWords("Unlink this phone?"), "You will need a new code from Shopify admin to link it again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Unlink", style: "destructive", onPress: () => void startUnlink() },
    ]);

  const banner =
    check.state === "ok" ? { tone: "success" as const, text: "Connected" }
    : check.state === "offline" ? { tone: "warning" as const, text: deviceWords("Cannot reach the server. This phone is still linked.") }
    : check.state === "problem" ? { tone: "warning" as const, text: deviceWords("The server had a problem. This phone is still linked.") }
    : null;

  return (
    <View style={styles.fill}>
      <Header title={deviceWords("This phone")} subtitle={desktop ? "Connection and notifications" : "Connection, app lock and notifications"} onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.body, dockPad]}>
        <Card>
          <CardTitle>Linked to</CardTitle>
          <View style={styles.facts}>
            <View>
              <Text variant="bodySm" tone="subdued">Store</Text>
              <Text variant="bodyMd" weight="medium">{session.shop}</Text>
            </View>
            <View>
              <Text variant="bodySm" tone="subdued">App version</Text>
              <Text variant="bodyMd" weight="medium">{installedVersion()}</Text>
            </View>
            <View>
              <Text variant="bodySm" tone="subdued">{deviceWords("This phone")}</Text>
              <Text variant="bodyMd" weight="medium">{check.state === "ok" ? check.deviceName : session.deviceName}</Text>
            </View>
          </View>
          <View accessibilityLiveRegion="polite" style={styles.state}>
            {check.state === "checking" ? <View style={styles.checking}><ActivityIndicator color={color.icon} /><Text variant="bodySm" tone="subdued">Checking the connection</Text></View> : null}
            {banner ? <Banner tone={banner.tone}>{banner.text}</Banner> : null}
            {check.state === "offline" || check.state === "problem" ? <Button onPress={() => void run()}>Try again</Button> : null}
          </View>
        </Card>

        <Card padded={false}>
          {desktop ? null : (<>
          <SwitchRow
            title="App lock"
            hint={lock.enabled ? "On. Whatzify asks for your fingerprint, face or PIN when you open it." : "Off. Turn on to ask for your fingerprint, face or PIN when you open Whatzify."}
            value={lock.enabled}
            busy={lockBusy}
            onToggle={() => void toggleLock()}
          />
          <View style={styles.rule} />
          </>)}
          <SwitchRow
            title="Notifications"
            hint={pushOn ? "On. You are told when a customer needs a person. The alert never shows the customer's name or message." : "Off. Turn on to be told when a customer needs a person."}
            value={pushOn === true}
            disabled={pushOn === null}
            busy={pushBusy}
            onToggle={() => void togglePush()}
            footnote={pushNote}
          />
        </Card>

        <Text variant="bodySm" tone="subdued" style={styles.note}>Your chats, orders and WhatsApp status update here within a few seconds of changing in Shopify. All eight pages are here.</Text>

        <Button variant="secondary" tone="critical" fullWidth onPress={unlink} disabled={leaving}>{leaving ? "Unlinking" : deviceWords("Unlink this phone")}</Button>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.s400, gap: space.s400 },
  facts: { gap: space.s300, marginTop: space.s200 },
  state: { gap: space.s300, marginTop: space.s300 },
  checking: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  rule: { height: 1, backgroundColor: color.border },
  note: { paddingHorizontal: space.s100 },
});
