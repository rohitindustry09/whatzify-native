import { useEffect, useRef, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

export type DialogButton = { text: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void };
type Request = { id: number; title: string; message?: string; buttons: readonly DialogButton[]; onDismiss?: () => void };

const MOST_SIDE_BY_SIDE = 2;
const listeners = new Set<() => void>();
let waiting: readonly Request[] = [];
let counter = 0;

const changed = () => listeners.forEach((listener) => listener());

/** Asks or tells the person something in a Polaris dialog. It takes the same arguments as Android's Alert.alert, so the two are interchangeable. Dialogs wait their turn if one is already open. */
export function dialog(title: string, message?: string, buttons?: readonly DialogButton[], options?: { onDismiss?: () => void }): void {
  counter += 1;
  waiting = [...waiting, { id: counter, title, message, buttons: buttons && buttons.length > 0 ? buttons : [{ text: "OK" }], onDismiss: options?.onDismiss }];
  changed();
}

/** Draws the dialogs. Put it once at the top of the app. */
export function DialogHost() {
  const [, redraw] = useState(0);
  const lastShown = useRef<Request | null>(null);
  useEffect(() => {
    const listener = () => redraw((n) => n + 1);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const current = waiting[0] ?? null;
  if (current) lastShown.current = current; // kept so the words stay on screen while the dialog fades away
  const shown = current ?? lastShown.current;

  const close = (button?: DialogButton) => {
    waiting = waiting.slice(1); // closed first, so a dialog the button opens is queued after it
    changed();
    button?.onPress?.();
  };
  const cancelButton = shown?.buttons.find((b) => b.style === "cancel");

  return (
    <Modal visible={current !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { close(cancelButton); if (!cancelButton) shown?.onDismiss?.(); }}>
      <View style={styles.backdrop}>
        {shown ? (
          <View style={styles.card} accessibilityViewIsModal>
            <Text variant="headingMd" accessibilityRole="header">{shown.title}</Text>
            {shown.message ? <Text variant="bodyMd" tone="subdued">{shown.message}</Text> : null}
            <View style={shown.buttons.length > MOST_SIDE_BY_SIDE ? styles.stacked : styles.row}>
              {shown.buttons.map((button, index) => {
                const quiet = button.style === "cancel" || (shown.buttons.length > 1 && index < shown.buttons.length - 1 && button.style !== "destructive");
                return (
                  <Button
                    key={`${shown.id}-${index}`} onPress={() => close(button)} fullWidth={shown.buttons.length > MOST_SIDE_BY_SIDE}
                    variant={quiet ? "secondary" : "primary"} tone={button.style === "destructive" ? "critical" : "default"}
                  >{button.text}</Button>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: color.backdrop, alignItems: "center", justifyContent: "center", padding: space.s500 },
  card: {
    width: "100%", maxWidth: 400, gap: space.s200, padding: space.s400, borderRadius: radius.r400, backgroundColor: color.bgSurface,
    shadowColor: "#000000", shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12,
  },
  row: { flexDirection: "row", justifyContent: "flex-end", gap: space.s200, marginTop: space.s200 },
  stacked: { gap: space.s200, marginTop: space.s200 },
});
