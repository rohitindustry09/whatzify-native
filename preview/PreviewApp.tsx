import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { Api } from "../src/api";
import { LinkedApp } from "../src/LinkedApp";
import { DialogHost } from "../src/ui/Dialog";
import { apkIo } from "../src/apkIo";
import { desktop } from "../src/desktop";
import { fakeApkIo } from "./fakeApkIo";
import { fakePhotoCache } from "./fakePhotoCache";
import { photoCache } from "../src/photoCache";
import { LockGate } from "../src/LockGate";
import { createLockSettings } from "../src/lock";
import { AssistantScreen } from "../src/screens/AssistantScreen";
import { AutomationsScreen } from "../src/screens/AutomationsScreen";
import { ChatListScreen, type ListView } from "../src/screens/ChatListScreen";
import { ChatScreen } from "../src/screens/ChatScreen";
import { HomeScreen } from "../src/screens/HomeScreen";
import { MoreScreen } from "../src/screens/MoreScreen";
import { OrdersScreen } from "../src/screens/OrdersScreen";
import { PairScreen } from "../src/screens/PairScreen";
import { PlaygroundScreen } from "../src/screens/PlaygroundScreen";
import { ReviewsScreen } from "../src/screens/ReviewsScreen";
import { StatusScreen } from "../src/screens/StatusScreen";
import { TabBar, type Tab } from "../src/screens/TabBar";
import { WhatsappScreen } from "../src/screens/WhatsappScreen";
import { useAppFonts } from "../src/ui/fonts";
import { fakeApi, fakeSession, fakeStorage } from "./fakeApi";

/** Shows the real screens with sample data in a browser: `npm run preview`, then open http://localhost:8099/#/home (or any name in the strip). */
const session = fakeSession;
const SLOW_MS = 6000;

/** The same sample data, but every answer takes a while, so the loading shapes can be looked at: add ?slow to the address, e.g. #/home?slow */
function slowly(base: Api): Api {
  return new Proxy(base, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => { await new Promise((resolve) => setTimeout(resolve, SLOW_MS)); return value.apply(target, args); };
    },
  });
}
const noop = () => undefined;
const fakeAuth = { hasHardwareAsync: async () => true, isEnrolledAsync: async () => true, authenticateAsync: async () => ({ success: true }) };

type Screen = { tab?: Tab; render: () => ReactNode };

function useScreens(api: Api): Record<string, Screen> {
  const [listView, setListView] = useState<ListView>({ filter: "all", typed: "" });
  const lockSettings = useMemo(() => createLockSettings(fakeStorage), []);
  return {
    app: { render: () => <LinkedApp api={api} session={session} onSignedOut={noop} onUnlink={async () => true} /> },
    pair: { render: () => <PairScreen api={api} onPaired={async () => undefined} /> },
    home: { tab: "home", render: () => <HomeScreen api={api} session={session} onOpenChat={noop} onOpenWhatsapp={noop} onSignedOut={noop} /> },
    chats: { tab: "chats", render: () => <ChatListScreen api={api} session={session} view={listView} onViewChange={setListView} onOpen={noop} onPhone={noop} onSignedOut={noop} /> },
    chat: { render: () => <ChatScreen api={api} session={session} waId="1" knownName="Asha Verma" onBack={noop} onSignedOut={noop} /> },
    orders: { tab: "orders", render: () => <OrdersScreen api={api} session={session} onSignedOut={noop} /> },
    whatsapp: { tab: "whatsapp", render: () => <WhatsappScreen api={api} session={session} onSignedOut={noop} /> },
    more: { tab: "more", render: () => <MoreScreen shop={session.shop} onOpen={noop} /> },
    assistant: { tab: "more", render: () => <AssistantScreen api={api} session={session} onBack={noop} onSignedOut={noop} /> },
    automations: { tab: "more", render: () => <AutomationsScreen api={api} session={session} onBack={noop} onOpenChat={noop} onSignedOut={noop} /> },
    reviews: { tab: "more", render: () => <ReviewsScreen api={api} session={session} onBack={noop} onSignedOut={noop} /> },
    playground: { tab: "more", render: () => <PlaygroundScreen api={api} session={session} onBack={noop} onSignedOut={noop} /> },
    status: { tab: "more", render: () => (
      <LockGate settings={lockSettings} auth={fakeAuth} onForget={noop}>
        <StatusScreen api={api} session={session} onBack={noop} onSignedOut={noop} onUnlink={async () => true} />
      </LockGate>
    ) },
  };
}

// A browser has a page address to read the screen name from. A phone (Expo Go) does not: it has a global `window` but no `window.location`.
const hasAddress = typeof window !== "undefined" && typeof window.location !== "undefined" && typeof window.addEventListener === "function";
const fromHash = (): string => (hasAddress ? window.location.hash.replace(/^#\/?/, "") : "");
const screenName = (hash: string): string => hash.split("?")[0] ?? "";
const isSlow = (hash: string): boolean => hash.split("?")[1] === "slow";

apkIo.current = fakeApkIo; // the browser has no installer, so the preview uses a pretend one
photoCache.current = fakePhotoCache; // and no phone folder to keep photos in

export default function PreviewApp() {
  const [hash, setHash] = useState(fromHash() || (hasAddress ? "" : "app")); // on a phone, open the whole app with the sample data
  const name = screenName(hash) || "home";
  const api = useMemo(() => (isSlow(hash) ? slowly(fakeApi) : fakeApi), [hash]);
  const [fontsReady, setFontsReady] = useState(false);
  const { ready } = useAppFonts();
  const screens = useScreens(api);
  useEffect(() => { if (ready) setFontsReady(true); }, [ready]);
  useEffect(() => {
    if (!hasAddress) return undefined;
    const onHash = () => setHash(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (desktop) { // the desktop program with sample data: the whole window, without the strip of screens
    return <SafeAreaProvider><View style={styles.desktop}>{fontsReady ? <>{screens[fromHash() === "pair" ? "pair" : "app"]!.render()}<DialogHost /></> : null}</View></SafeAreaProvider>;
  }

  const current = screens[name] ?? screens.home!;
  return (
    <SafeAreaProvider>
      <View style={styles.page}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow}>
          {Object.keys(screens).map((key) => (
            <Pressable key={key} onPress={() => { if (hasAddress) window.location.hash = `/${key}`; else setHash(key); }} style={[styles.chip, key === name && styles.chipOn]}>
              <Text style={[styles.chipText, key === name && styles.chipTextOn]}>{key}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.frame}>
          {fontsReady ? (
            <>
              <View style={styles.screen}>{current.render()}</View>
              {current.tab ? <TabBar current={current.tab} onSelect={noop} /> : null}
              <DialogHost />
            </>
          ) : <ActivityIndicator style={styles.screen} />}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  desktop: { flex: 1, backgroundColor: "#F1F1F1" },
  page: { flex: 1, backgroundColor: "#CFCFCF" },
  strip: { flexGrow: 0, backgroundColor: "#222" },
  stripRow: { gap: 4, padding: 4 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: "#444" },
  chipOn: { backgroundColor: "#fff" },
  chipText: { color: "#ddd", fontSize: 11 },
  chipTextOn: { color: "#000" },
  frame: { flex: 1, width: "100%", maxWidth: 430, alignSelf: "center", backgroundColor: "#F1F1F1" },
  screen: { flex: 1 },
});
