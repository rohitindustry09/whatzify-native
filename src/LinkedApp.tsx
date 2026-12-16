import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import * as Notifications from "expo-notifications";
import type { Api } from "./api";
import { screenFromData } from "./push";
import { ChatListScreen, type ListView } from "./screens/ChatListScreen";
import { ChatScreen } from "./screens/ChatScreen";
import { AssistantScreen } from "./screens/AssistantScreen";
import { AutomationsScreen } from "./screens/AutomationsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { MoreScreen, type MoreTarget } from "./screens/MoreScreen";
import { PlaygroundScreen } from "./screens/PlaygroundScreen";
import { ReviewsScreen } from "./screens/ReviewsScreen";
import { OrdersScreen } from "./screens/OrdersScreen";
import { StatusScreen } from "./screens/StatusScreen";
import { TabBar, type Tab } from "./screens/TabBar";
import { WhatsappScreen } from "./screens/WhatsappScreen";
import type { Session } from "./session";
import { colors } from "./theme";

type View_ = { name: "tab" } | { name: "chat"; waId: string };

type Props = {
  api: Api;
  session: Session;
  onSignedOut: (notice: string) => void;
  onUnlink: () => Promise<boolean>;
};

/** What the phone shows once it is linked: the pages along the bottom, and a conversation that opens over them. */
export function LinkedApp({ api, session, onSignedOut, onUnlink }: Props) {
  const [tab, setTab] = useState<Tab>("home");
  const [more, setMore] = useState<MoreTarget | null>(null); // a page opened from the More tab
  const [view, setView] = useState<View_>({ name: "tab" });
  const [listView, setListView] = useState<ListView>({ filter: "all", typed: "" }); // kept here so coming back from a chat finds the list as it was

  useEffect(() => {
    // While the app is open an alert still shows as a banner (no sound), so one that arrives on another page is not missed.
    Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  }, []);

  useEffect(() => {
    // Tapping a notification opens the chats, whether the app was running or was started by the tap.
    const open = (data: unknown) => {
      if (screenFromData(data) !== "chats") return;
      setView({ name: "tab" });
      setMore(null);
      setTab("chats");
    };
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => open(response.notification.request.content.data));
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      open(response.notification.request.content.data);
      Notifications.clearLastNotificationResponse(); // so the same tap is not replayed the next time this screen starts
    }).catch(() => undefined);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // The Android back button goes one step back inside the app instead of closing it: out of a chat, then to Home.
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (view.name === "chat") { setView({ name: "tab" }); return true; }
      if (tab === "more" && more !== null) { setMore(null); return true; }
      if (tab !== "home") { setTab("home"); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [view.name, tab, more]);

  if (view.name === "chat") return <ChatScreen api={api} session={session} waId={view.waId} onBack={() => setView({ name: "tab" })} onSignedOut={onSignedOut} />;

  const openChat = (waId: string) => { setTab("chats"); setView({ name: "chat", waId }); }; // back from it lands on the chat list
  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        {tab === "home" ? <HomeScreen api={api} session={session} onOpenChat={openChat} onOpenWhatsapp={() => setTab("whatsapp")} onSignedOut={onSignedOut} /> : null}
        {tab === "chats" ? <ChatListScreen api={api} session={session} view={listView} onViewChange={setListView} onOpen={openChat} onPhone={() => { setMore("phone"); setTab("more"); }} onSignedOut={onSignedOut} /> : null}
        {tab === "orders" ? <OrdersScreen api={api} session={session} onSignedOut={onSignedOut} /> : null}
        {tab === "whatsapp" ? <WhatsappScreen api={api} session={session} onSignedOut={onSignedOut} /> : null}
        {tab === "more" && more === null ? <MoreScreen shop={session.shop} onOpen={setMore} /> : null}
        {tab === "more" && more === "assistant" ? <AssistantScreen api={api} session={session} onBack={() => setMore(null)} onSignedOut={onSignedOut} /> : null}
        {tab === "more" && more === "automations" ? <AutomationsScreen api={api} session={session} onBack={() => setMore(null)} onSignedOut={onSignedOut} /> : null}
        {tab === "more" && more === "reviews" ? <ReviewsScreen api={api} session={session} onBack={() => setMore(null)} onSignedOut={onSignedOut} /> : null}
        {tab === "more" && more === "playground" ? <PlaygroundScreen api={api} session={session} onBack={() => setMore(null)} onSignedOut={onSignedOut} /> : null}
        {tab === "more" && more === "phone" ? <StatusScreen api={api} session={session} onBack={() => setMore(null)} onSignedOut={onSignedOut} onUnlink={onUnlink} /> : null}
      </View>
      <TabBar current={tab} onSelect={(next) => { setMore(null); setTab(next); }} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.paper } });
