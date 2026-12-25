import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { createApi } from "./src/api";
import { API_BASE } from "./src/config";
import { LinkedApp } from "./src/LinkedApp";
import { LockGate } from "./src/LockGate";
import { bannerMemory } from "./src/bannerStore";
import { createLockSettings } from "./src/lock";
import { photoCache } from "./src/photoCache";
import { PairScreen } from "./src/screens/PairScreen";
import { createSessionStore, type Session } from "./src/session";
import { colors } from "./src/theme";
import { useAppFonts } from "./src/ui/fonts";
import { DialogHost } from "./src/ui/Dialog";

type Phase = { name: "loading" } | { name: "pair"; notice?: string } | { name: "linked"; session: Session };

export default function App() {
  const api = useMemo(() => createApi({ baseUrl: API_BASE }), []);
  const store = useMemo(() => createSessionStore(SecureStore), []);
  const lockSettings = useMemo(() => createLockSettings(SecureStore), []);
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const { ready: fontsReady } = useAppFonts();
  const booting = phase.name === "loading" || !fontsReady; // nothing is drawn until the font is ready, so no screen flashes in the system font

  useEffect(() => {
    let current = true;
    void store.load().then((session) => { if (current) setPhase(session ? { name: "linked", session } : { name: "pair" }); });
    return () => { current = false; };
  }, [store]);

  const onPaired = useCallback(async (session: Session) => {
    await store.save(session); // throws when the phone cannot save it: the pairing screen then says so
    setPhase({ name: "linked", session });
  }, [store]);

  const onSignedOut = useCallback((notice: string) => {
    // The photos kept for this phone go with the link: nobody who picks it up next finds a customer's picture on it.
    void Promise.all([store.clear(), photoCache.current.clear(), bannerMemory.forgetAll()]).finally(() => setPhase({ name: "pair", notice }));
  }, [store]);

  const onUnlink = useCallback(async (session: Session) => {
    const confirmed = (await api.unlink(session.token)).ok;
    await store.clear(); // whatever the server said, this phone forgets the token
    await photoCache.current.clear(); // and the customers' photos it kept
    await bannerMemory.forgetAll();
    setPhase({ name: "pair" });
    return confirmed;
  }, [api, store]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        {booting ? <ActivityIndicator style={styles.fill} color={colors.accent} /> : null}
        {!booting && phase.name === "pair" ? <PairScreen api={api} notice={phase.notice} onPaired={onPaired} /> : null}
        {!booting && phase.name === "linked" ? (
          <LockGate settings={lockSettings} auth={LocalAuthentication} onForget={() => { void onUnlink(phase.session); }}>
            <LinkedApp session={phase.session} api={api} onSignedOut={onSignedOut} onUnlink={() => onUnlink(phase.session)} />
          </LockGate>
        ) : null}
        <DialogHost />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.paper } });
