import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, View, useWindowDimensions } from "react-native";
import * as Notifications from "expo-notifications";
import type { Api } from "./api";
import { desktop, isWide } from "./desktop";
import { sidewaysWheel } from "./sidewaysWheel";
import { screenFromData } from "./push";
import { requestUpdateCheck } from "./updateMemory";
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
import type { Place } from "./screens/SideNav";
import { OnePage, SideBySide, WideLayout } from "./screens/WideLayout";
import { UpdateBanner } from "./screens/UpdateBanner";
import { WhatsappScreen } from "./screens/WhatsappScreen";
import type { Session } from "./session";
import { photoCache } from "./photoCache";
import { closeCache, openCache } from "./screenCache";
import { color } from "./ui";
import { SlideStage } from "./ui/SlideStage";
import type { Route } from "./ui/slide";

const TAB_ORDER: Record<Tab, number> = { home: 0, chats: 1, orders: 2, whatsapp: 3, more: 4 };
const PAGES_ROUTE: Route = { key: "pages", group: "root", depth: 0, order: 0 };

type View_ = { name: "tab" } | { name: "chat"; waId: string; name_?: string }; // name_ is the customer's name from the row you tapped, shown while the chat loads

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
  const wide = isWide(useWindowDimensions().width);
  const [listView, setListView] = useState<ListView>({ filter: "all", typed: "" }); // kept here so coming back from a chat finds the list as it was

  useEffect(() => { openCache(); return closeCache; }, []); // what pages last showed is kept only while this phone stays linked
  useEffect(() => { void photoCache.current.prune(); }, []); // saved photos older than a month, or past the size limit, are removed each time the app opens

  useEffect(() => {
    // While the app is open an alert still shows as a banner (no sound), so one that arrives on another page is not missed.
    Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  }, []);

  useEffect(() => {
    // Tapping a notification opens the chats, whether the app was running or was started by the tap.
    const open = (data: unknown) => {
      const screen = screenFromData(data);
      if (screen === null) return;
      setView({ name: "tab" });
      setMore(null);
      setTab(screen === "update" ? "home" : "chats"); // the update notice sits above every page; Home is just where the app opens
      if (screen === "update") requestUpdateCheck();
    };
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => open(response.notification.request.content.data));
    // One that arrives while the app is open does not have to be tapped: the app looks for the new version at once.
    const arrived = Notifications.addNotificationReceivedListener((notification) => { if (screenFromData(notification.request.content.data) === "update") requestUpdateCheck(); });
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      open(response.notification.request.content.data);
      Notifications.clearLastNotificationResponse(); // so the same tap is not replayed the next time this screen starts
    }).catch(() => undefined);
    return () => { subscription.remove(); arrived.remove(); };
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

  useEffect(() => (desktop ? sidewaysWheel() : undefined), []);
  useEffect(() => desktop?.onOpenChats(() => { setView({ name: "tab" }); setMore(null); setTab("chats"); }), []); // an alert on the computer was clicked

  const openChat = (waId: string, name?: string) => { setTab("chats"); setView({ name: "chat", waId, name_: name }); }; // back from it lands on the chat list
  const openChatHere = (waId: string, name?: string) => setView({ name: "chat", waId, name_: name }); // from Activity: the tab stays, so back lands on Activity and not on the chat list
  const closeSub = wide ? undefined : () => setMore(null); // on a computer every page has its place at the left, so there is no menu to go back to

  const openChatId = view.name === "chat" ? view.waId : undefined;
  const chat = view.name === "chat"
    ? (onBack?: () => void) => <ChatScreen key={view.waId} api={api} session={session} waId={view.waId} knownName={view.name_} onBack={onBack} onSignedOut={onSignedOut} />
    : null;
  const leaveChat = () => setView({ name: "tab" });

  const page = (() => {
    if (tab === "home") return <HomeScreen api={api} session={session} onOpenChat={openChat} onOpenWhatsapp={() => setTab("whatsapp")} onSignedOut={onSignedOut} />;
    if (tab === "chats") return <ChatListScreen api={api} session={session} view={listView} onViewChange={setListView} selected={wide ? openChatId : undefined} onOpen={openChat} onPhone={wide ? undefined : () => { setMore("phone"); setTab("more"); }} onSignedOut={onSignedOut} />;
    if (tab === "orders") return <OrdersScreen api={api} session={session} onSignedOut={onSignedOut} />;
    if (tab === "whatsapp") return <WhatsappScreen api={api} session={session} onSignedOut={onSignedOut} />;
    if (more === null && !wide) return <MoreScreen shop={session.shop} onOpen={setMore} />;
    if (more === "assistant") return <AssistantScreen api={api} session={session} onBack={closeSub} onSignedOut={onSignedOut} />;
    if (more === "automations") return <AutomationsScreen api={api} session={session} onBack={closeSub} onOpenChat={openChatHere} onSignedOut={onSignedOut} />;
    if (more === "reviews") return <ReviewsScreen api={api} session={session} onBack={closeSub} onSignedOut={onSignedOut} />;
    if (more === "playground") return <PlaygroundScreen api={api} session={session} onBack={closeSub} onSignedOut={onSignedOut} />;
    return <StatusScreen api={api} session={session} onBack={closeSub} onSignedOut={onSignedOut} onUnlink={onUnlink} />;
  })();
  if (wide) {
    const current: Place = tab === "more" ? more ?? "phone" : tab;
    const go = (place: Place) => {
      const main = place === "home" || place === "chats" || place === "orders" || place === "whatsapp";
      if (place !== "chats") leaveChat(); // Chats keeps the one you had open
      setMore(main ? null : place);
      setTab(main ? place : "more");
    };
    return (
      <WideLayout current={current} shop={session.shop} onSelect={go}>
        {tab === "chats" ? <SideBySide list={page} chat={chat?.() ?? null} /> : <OnePage key={current}>{chat ? chat(leaveChat) : page}</OnePage>}
      </WideLayout>
    );
  }

  // Pages slide along the tab bar; a page opened from More slides over it; a chat slides over everything.
  const pageRoute: Route = { key: tab === "more" ? `more:${more ?? "menu"}` : tab, group: tab, depth: tab === "more" && more !== null ? 1 : 0, order: TAB_ORDER[tab] };
  const pages = (
    <View style={styles.fill}>
      <UpdateBanner api={api} token={session.token} />
      <SlideStage route={pageRoute}>{page}</SlideStage>
      <TabBar current={tab} onSelect={(next) => { setMore(null); setTab(next); }} />
    </View>
  );
  const chatRoute: Route = view.name === "chat" ? { key: `chat:${view.waId}`, group: "root", depth: 1, order: 0 } : PAGES_ROUTE;
  return (
    <SlideStage route={chatRoute}>
      {chat ? chat(leaveChat) : pages}
    </SlideStage>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: color.bg } });
