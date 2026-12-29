import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardLift } from "../KeyboardLift";
import { useLock } from "../LockGate";
import type { Api, ExceptChat } from "../api";
import { chatCountLabel, stampOf } from "../chatFormat";
import { chosenChats, exceptChanges, exceptCount, exceptFields, hasChanges, rowLine, rowTitle, toggleChat, type PickChat } from "../resumeExcept";
import { usePickList } from "../usePickList";
import { Avatar, Button, FilterPills, Icon, IconButton, ListSkeleton, SearchField, Text, color, radius, space } from "../ui";

type Props = {
  visible: boolean; api: Api; token: string;
  saved: readonly ExceptChat[];
  busy: boolean;
  onClose: () => void;
  /** Saves the difference. Gives back what went wrong, or null when it was saved. */
  onSave: (fields: Record<string, string>) => Promise<string | null>;
  onSignedOut: () => void;
};
type View_ = "all" | "chosen";
const CENTRED_FROM = 700; // on a tablet or computer the popup is a card in the middle, not a sheet from the bottom

/** Search your chats and tick as many as you like. Nothing changes until you press Save. */
export function ChatPicker({ visible, onClose, ...rest }: Props) {
  const { locked } = useLock(); // this popup floats above the lock screen, so it waits until the app is unlocked
  const centred = useWindowDimensions().width >= CENTRED_FROM;
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={visible && !locked} transparent animationType={centred ? "fade" : "slide"} statusBarTranslucent onRequestClose={onClose}>
      <KeyboardLift style={[styles.backdrop, centred ? styles.backdropCentred : { paddingTop: inset.top + space.s600 }]}>
        <View style={[styles.sheet, centred ? styles.sheetCentred : { paddingBottom: inset.bottom }]} accessibilityViewIsModal>
          {visible ? <Picker {...rest} onClose={onClose} /> : null}
        </View>
      </KeyboardLift>
    </Modal>
  );
}

/** Drawn anew each time the popup opens, so it always starts from what is saved. */
function Picker({ api, token, saved, busy, onClose, onSave, onSignedOut }: Omit<Props, "visible">) {
  const [typed, setTyped] = useState("");
  const [view, setView] = useState<View_>("all");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(saved.map((c) => c.waId)));
  const [known, setKnown] = useState<ReadonlyMap<string, PickChat>>(() => new Map(saved.map((c) => [c.waId, { ...c, preview: "" }])));
  const [problem, setProblem] = useState<string | null>(null);
  const list = usePickList(api, token, typed, true, onSignedOut);
  const { chats } = list;
  useEffect(() => { if (chats.length) setKnown((before) => new Map([...before, ...chats.map((c) => [c.waId, c] as const)])); }, [chats]); // so a ticked chat still has its name after the next search

  const toggle = useCallback((waId: string) => { setProblem(null); setChosen((now) => toggleChat(now, waId)); }, []);
  const changes = useMemo(() => exceptChanges(saved.map((c) => c.waId), chosen), [saved, chosen]);
  const rows = view === "all" ? chats : chosenChats(known, chosen, typed);
  const searching = list.waiting && typed.trim() !== list.query;
  const line = view === "chosen" ? exceptCount(chosen.size)
    : list.status === "loading" ? "Loading chats" : searching ? "Searching…" : list.status === "ready" ? chatCountLabel("all", list.total, list.total, list.query !== "") : "Could not load chats";
  const save = async () => {
    setProblem(null);
    const wrong = await onSave(exceptFields(changes));
    if (wrong !== null) setProblem(wrong);
  };

  return (
    <>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text variant="headingMd" accessibilityRole="header">Select chats to leave out</Text>
          <Text variant="bodySm" tone="subdued">Tap every chat that should stay with you once it needs a human.</Text>
        </View>
        <IconButton name="x" label="Close without saving" onPress={onClose} filled />
      </View>
      <View style={styles.tools}>
        <SearchField value={typed} onChangeText={setTyped} placeholder="Search name, number or message" autoCorrect={false} autoCapitalize="none" returnKeyType="search" accessibilityLabel="Search chats" />
        <View style={styles.pills}>
          <FilterPills compact items={[{ key: "all", label: "All chats" }, { key: "chosen", label: `Chosen (${chosen.size})` }]} selected={view} onSelect={(key) => setView(key as View_)} />
          <Text variant="bodySm" tone="subdued" numberOfLines={1} style={styles.count} accessibilityLiveRegion="polite">{line}</Text>
        </View>
      </View>
      <View style={styles.list}>
        {view === "all" && chats.length === 0 && list.status !== "ready" ? (
          list.status === "loading" ? <ListSkeleton /> : (
            <View style={styles.center}>
              <Text tone="subdued" style={styles.centerText}>{list.status === "offline" ? "Cannot reach the server. Check your internet connection." : "The server had a problem."}</Text>
              <Button onPress={list.retry}>Try again</Button>
            </View>
          )
        ) : (
          <FlatList
            data={rows} extraData={chosen} keyExtractor={(c) => c.waId} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            renderItem={({ item }) => <PickRow chat={item} on={chosen.has(item.waId)} onToggle={toggle} />}
            onEndReached={view === "all" ? list.more : undefined} onEndReachedThreshold={0.6}
            ListEmptyComponent={<Text tone="subdued" style={styles.empty}>{view === "chosen" ? (chosen.size === 0 ? "No chats chosen yet." : "None of the chosen chats match.") : list.waiting ? "Searching…" : list.query ? "No chats match your search." : "No chats here yet."}</Text>}
            ListFooterComponent={view === "all" && list.waiting && rows.length > 0 && !searching ? <ActivityIndicator color={color.icon} style={styles.more} /> : undefined}
          />
        )}
      </View>
      <View style={styles.foot}>
        {problem ? <Text variant="bodySm" tone="critical" accessibilityLiveRegion="polite">{problem}</Text> : null}
        <Button variant="primary" fullWidth loading={busy} disabled={!hasChanges(changes)} onPress={() => void save()}>{`Save (${exceptCount(chosen.size).toLowerCase()})`}</Button>
      </View>
    </>
  );
}

const PickRow = memo(function PickRow({ chat, on, onToggle }: { chat: PickChat; on: boolean; onToggle: (waId: string) => void }) {
  const title = rowTitle(chat);
  const line = rowLine(chat);
  return (
    <Pressable
      onPress={() => onToggle(chat.waId)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${title}. ${line}`}
      style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.rowPressed]}
    >
      <View style={[styles.box, on && styles.boxOn]}>{on ? <Icon name="check" size={18} tint={color.textBrandOnBgFill} /> : null}</View>
      <Avatar name={chat.name} size={40} />
      <View style={styles.rowText}>
        <View style={styles.rowTop}>
          <Text variant="bodyMd" weight="semibold" numberOfLines={1} style={styles.grow}>{title}</Text>
          <Text variant="bodyXs" tone="subdued">{stampOf(chat.at ?? null)}</Text>
        </View>
        <Text variant="bodySm" tone="subdued" numberOfLines={1}>{line}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.backdrop },
  backdropCentred: { alignItems: "center", justifyContent: "center", padding: space.s600 },
  sheet: { flex: 1, overflow: "hidden", backgroundColor: color.bgSurface, borderTopLeftRadius: radius.r400, borderTopRightRadius: radius.r400 },
  sheetCentred: { width: "100%", maxWidth: 560, maxHeight: 720, borderRadius: radius.r400 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.s300, paddingHorizontal: space.s400, paddingTop: space.s400, paddingBottom: space.s300 },
  headText: { flex: 1, gap: space.s050 },
  tools: { gap: space.s200, paddingHorizontal: space.s400, paddingBottom: space.s200, borderBottomWidth: 1, borderBottomColor: color.border },
  pills: { flexDirection: "row", alignItems: "center", gap: space.s300 },
  count: { flex: 1, textAlign: "right" },
  list: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s400 },
  centerText: { textAlign: "center" },
  empty: { marginTop: space.s800, textAlign: "center", paddingHorizontal: space.s400 },
  more: { paddingVertical: space.s400 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s300, minHeight: 64, paddingHorizontal: space.s400, paddingVertical: space.s200, borderBottomWidth: 1, borderBottomColor: color.borderSecondary },
  rowOn: { backgroundColor: color.bgSurfaceSelected },
  rowPressed: { backgroundColor: color.bgSurfaceHover },
  box: { width: 22, height: 22, borderRadius: radius.r100, borderWidth: 1.5, borderColor: color.inputBorder, alignItems: "center", justifyContent: "center", backgroundColor: color.bgSurface },
  boxOn: { borderColor: color.bgFillBrand, backgroundColor: color.bgFillBrand },
  rowText: { flex: 1, gap: space.s025 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  grow: { flex: 1 },
  foot: { gap: space.s200, padding: space.s400, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.bgSurface },
});
