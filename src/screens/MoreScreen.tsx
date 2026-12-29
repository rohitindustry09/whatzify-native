import { ScrollView, StyleSheet, View } from "react-native";
import { Card, Row, color, space, type IconName } from "../ui";
import { IconTile } from "../ui/IconTile";
import { Header } from "./parts";
import { dockPad } from "./dock";
import { desktop, deviceWords } from "../desktop";

export type MoreTarget = "assistant" | "automations" | "reviews" | "playground" | "phone";
export const MORE_ITEMS: { key: MoreTarget; title: string; text: string; icon: IconName }[] = [
  { key: "assistant", title: "AI assistant", text: "Name, tone, instructions and earlier versions", icon: "magic" },
  { key: "automations", title: "Automations", text: "Order messages, chat wording, who receives them, activity", icon: "automation" },
  { key: "reviews", title: "Reviews", text: "Delivered orders, who was asked for a review, and what is coming up", icon: "star" },
  { key: "playground", title: "AI Playground", text: "Practice chat with the assistant. Nothing reaches real customers", icon: "play" },
  { key: "phone", title: deviceWords("This phone"), text: desktop ? "Check the connection and notifications, or unlink this computer" : "Check the connection, app lock and notifications, or unlink this phone", icon: desktop ? "desktop" : "mobile" },
];

/** The pages that do not fit along the bottom, listed like Shopify's own settings. */
export function MoreScreen({ shop, onOpen }: { shop: string; onOpen: (target: MoreTarget) => void }) {
  return (
    <View style={styles.fill}>
      <Header title="More" subtitle={shop} />
      <ScrollView contentContainerStyle={[styles.list, dockPad]}>
        <Card padded={false}>
          {MORE_ITEMS.map((i, index) => (
            <Row
              key={i.key}
              leading={<IconTile name={i.icon} />}
              title={i.title}
              subtitle={i.text}
              subtitleLines={2}
              chevron
              divider={index < MORE_ITEMS.length - 1}
              onPress={() => onOpen(i.key)}
              accessibilityLabel={`${i.title}. ${i.text}`}
            />
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  list: { padding: space.s400 },
});
