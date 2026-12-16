import { StyleSheet, View } from "react-native";
import { Card, CardTitle } from "./Card";
import { Bone, Loading } from "./Skeleton";
import { Text } from "./Text";
import { color, radius, space } from "./tokens";

/** One loading shape per kind of page. Each keeps the real headings and labels and shimmers only where data goes. */

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index);

/** Rows like the chat list: a round picture, two lines and a time. */
function ListRows({ count }: { count: number }) {
  return (
    <>
      {range(count).map((i) => (
        <View key={i} style={[styles.listRow, i < count - 1 && styles.divider]}>
          <Bone w={44} h={44} r={22} />
          <View style={styles.grow}>
            <Bone w={i % 2 ? "38%" : "52%"} h={14} />
            <Bone w={i % 3 ? "82%" : "64%"} h={12} />
          </View>
          <Bone w={32} h={11} />
        </View>
      ))}
    </>
  );
}

export function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Loading style={styles.surface}>
      <ListRows count={rows} />
    </Loading>
  );
}

function StatTile({ label }: { label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="bodySm" tone="subdued">{label}</Text>
      <Bone w="46%" h={28} r={radius.r200} />
    </View>
  );
}

const HOME_TILES = ["Open chats", "Needs a human", "Messages received", "AI replies", "Team replies", "Carts waiting"];

/** Home as it will look: the real section headings and tile names, bars where the numbers go. */
export function HomeSkeleton() {
  return (
    <Loading style={styles.page}>
      <Card padded={false}>
        <View style={styles.listRow}>
          <View style={styles.grow}>
            <Text variant="bodyMd" weight="semibold">WhatsApp</Text>
            <Bone w="48%" h={12} />
          </View>
          <Bone w={76} h={22} r={11} />
        </View>
      </Card>
      <Text variant="headingSm" tone="subdued">Last 24 hours</Text>
      <View style={styles.tiles}>{HOME_TILES.map((label) => <StatTile key={label} label={label} />)}</View>
      <CardTitle>Recent conversations</CardTitle>
      <Card padded={false}><ListRows count={4} /></Card>
    </Loading>
  );
}

/** Order cards: a name and a status, what was sent, and two buttons. */
export function OrdersSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <Loading style={styles.page}>
      {range(cards).map((i) => (
        <Card key={i}>
          <View style={styles.between}>
            <Bone w="34%" h={16} />
            <Bone w={70} h={22} r={11} />
          </View>
          <Bone w="58%" h={12} />
          <Bone w="40%" h={12} />
          <View style={styles.buttons}>
            <Bone w="100%" h={44} r={radius.r200} />
            <Bone w="100%" h={44} r={radius.r200} />
          </View>
        </Card>
      ))}
    </Loading>
  );
}

/** A form page: each section keeps its real heading and field names, with a bar for the box. */
export type FormSection = { title: string; fields: string[] };

export function FormSkeleton({ sections }: { sections: FormSection[] }) {
  return (
    <Loading style={styles.page}>
      {sections.map((section) => (
        <Card key={section.title}>
          <CardTitle>{section.title}</CardTitle>
          {section.fields.map((field) => (
            <View key={field} style={styles.field}>
              <Text variant="bodyMd" weight="medium">{field}</Text>
              <Bone h={44} r={radius.r300} />
            </View>
          ))}
        </Card>
      ))}
    </Loading>
  );
}

function CardBlocks({ cards, lines }: { cards: number; lines: number }) {
  return (
    <>
      {range(cards).map((i) => (
        <Card key={i}>
          <Bone w="40%" h={16} />
          {range(lines).map((line) => <Bone key={line} w={line === lines - 1 ? "62%" : "100%"} h={12} />)}
        </Card>
      ))}
    </>
  );
}

/** Cards of a heading and a few lines, for pages whose headings depend on the store. `padded={false}` is for use inside a list that already has its own margins. */
export function CardsSkeleton({ cards = 3, lines = 3, padded = true }: { cards?: number; lines?: number; padded?: boolean }) {
  return (
    <Loading style={padded ? styles.page : styles.stack}>
      <CardBlocks cards={cards} lines={lines} />
    </Loading>
  );
}

/** Stat tiles with a list of cards below, for Reviews. */
export function StatsAndCardsSkeleton() {
  return (
    <Loading style={styles.page}>
      <View style={styles.tiles}>
        {range(3).map((i) => (
          <View key={i} style={styles.stat}>
            <Bone w="60%" h={12} />
            <Bone w="40%" h={28} />
          </View>
        ))}
      </View>
      <CardBlocks cards={3} lines={2} />
    </Loading>
  );
}

/** The WhatsApp page: the connection card, then a few facts. */
export function WhatsappSkeleton() {
  return (
    <Loading style={styles.page}>
      <Card>
        <View style={styles.between}>
          <Bone w="44%" h={18} />
          <Bone w={76} h={22} r={11} />
        </View>
        <Bone w="86%" h={12} />
        <Bone w="62%" h={12} />
        <View style={styles.buttons}>
          <Bone w="100%" h={44} r={radius.r200} />
          <Bone w="100%" h={44} r={radius.r200} />
        </View>
      </Card>
      <Card>
        {range(4).map((i) => (
          <View key={i} style={styles.between}>
            <Bone w="30%" h={12} />
            <Bone w="26%" h={12} />
          </View>
        ))}
      </Card>
    </Loading>
  );
}

/** A conversation: bubbles from both sides, in the same places the real ones will be. */
export function ChatSkeleton() {
  const bubbles: { mine: boolean; w: `${number}%`; h: number }[] = [
    { mine: false, w: "62%", h: 44 }, { mine: true, w: "52%", h: 44 }, { mine: false, w: "72%", h: 64 }, { mine: true, w: "40%", h: 36 }, { mine: false, w: "56%", h: 44 },
  ];
  return (
    <Loading style={styles.chat}>
      {bubbles.map((b, i) => (
        <View key={i} style={[styles.bubbleRow, b.mine && styles.mine]}>
          <Bone w={b.w} h={b.h} r={radius.r400} />
        </View>
      ))}
    </Loading>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.s400, gap: space.s300 },
  stack: { gap: space.s300 },
  surface: { backgroundColor: color.bgSurface },
  grow: { flex: 1, gap: space.s100 },
  listRow: { flexDirection: "row", alignItems: "center", gap: space.s300, paddingHorizontal: space.s400, paddingVertical: space.s300 },
  divider: { borderBottomColor: color.borderSecondary, borderBottomWidth: 1 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s200 },
  stat: { flexBasis: "30%", flexGrow: 1, backgroundColor: color.bgSurface, borderColor: color.borderSecondary, borderWidth: 1, borderRadius: radius.r300, padding: space.s300, gap: space.s100 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s200 },
  buttons: { gap: space.s200, marginTop: space.s100 },
  field: { gap: space.s100 },
  chat: { padding: space.s400, gap: space.s300 },
  bubbleRow: { flexDirection: "row" },
  mine: { justifyContent: "flex-end" },
});
