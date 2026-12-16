import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, space } from "../theme";
import { Header } from "./parts";

export type MoreTarget = "assistant" | "automations" | "reviews" | "playground" | "phone";
const ITEMS: { key: MoreTarget; title: string; text: string }[] = [
  { key: "assistant", title: "AI assistant", text: "Name, tone, instructions and earlier versions" },
  { key: "automations", title: "Automations", text: "Order messages, chat wording, who receives them, activity" },
  { key: "reviews", title: "Reviews", text: "Delivered orders, who was asked for a review, and what is coming up" },
  { key: "playground", title: "AI Playground", text: "Practice chat with the assistant. Nothing reaches real customers" },
  { key: "phone", title: "This phone", text: "Check the connection or unlink this phone" },
];

/** The pages that do not fit along the bottom. */
export function MoreScreen({ shop, onOpen }: { shop: string; onOpen: (target: MoreTarget) => void }) {
  return (
    <View style={styles.fill}>
      <Header title="More" subtitle={shop} />
      <View style={styles.list}>
        {ITEMS.map((i) => (
          <Pressable key={i.key} onPress={() => onOpen(i.key)} accessibilityRole="button" accessibilityLabel={`${i.title}. ${i.text}`} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <Text style={styles.title}>{i.title}</Text>
            <Text style={styles.text}>{i.text}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  list: { padding: space.m, gap: space.s },
  item: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: space.m, gap: 2 },
  title: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  text: { color: colors.muted, fontSize: 13 },
  pressed: { opacity: 0.7 },
});
