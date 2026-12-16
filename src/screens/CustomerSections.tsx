import { StyleSheet, View } from "react-native";
import type { ShopperOrder, ShopperProfile } from "../api";
import { budgetLabel, capital, fulfillmentTone, journeyLabel, needLabel, paymentTone, sinceLabel, stageLabel, stageTone, topicLabel } from "../customerFormat";
import { Avatar, Badge, Banner, Card, CardTitle, Text, badgeToneOf, color, space } from "../ui";

const Empty = ({ children }: { children: string }) => <Text variant="bodyMd" tone="subdued">{children}</Text>;
const Chips = ({ items }: { items: string[] }) => <View style={styles.chips}>{items.map((item) => <Badge key={item}>{item}</Badge>)}</View>;

/** Who this is: avatar, name, number, since when, and any tags. Shown at once from the tapped row while the rest loads. */
export function CustomerHero({ name, phone, status, tags, since }: { name: string; phone: string; status?: string; tags?: string[]; since?: string }) {
  const lines = [phone ? `+${phone.replace(/^\+/, "")}` : null, since ? sinceLabel(since) : null].filter(Boolean);
  return (
    <View style={styles.hero}>
      <Avatar name={name} size={72} />
      <Text variant="headingLg" numberOfLines={2} style={styles.center} accessibilityRole="header">{name}</Text>
      {lines.map((line) => <Text key={line} variant="bodyMd" tone="subdued" selectable>{line}</Text>)}
      {status || (tags && tags.length > 0) ? <View style={styles.chips}>{status ? <Badge tone={status === "resolved" ? "success" : "info"}>{capital(status)}</Badge> : null}{(tags ?? []).map((t) => <Badge key={t}>{t}</Badge>)}</View> : null}
    </View>
  );
}

export function InterestCard({ interest }: { interest: ShopperProfile["interest"] }) {
  const nothing = interest.interests.length === 0 && interest.budgetMax === null && interest.notInterestedIn.length === 0;
  return (
    <Card>
      <CardTitle>Interested in</CardTitle>
      <View style={styles.chips}><Badge tone="info">{journeyLabel(interest.journey)}</Badge></View>
      {interest.interests.length > 0 ? <Chips items={interest.interests} /> : null}
      {interest.budgetMax !== null ? <Text variant="bodyMd">{budgetLabel(interest.budgetMax)}</Text> : null}
      {interest.notInterestedIn.length > 0 ? (<><Text variant="bodySm" tone="subdued">Not interested in</Text><Chips items={interest.notInterestedIn} /></>) : null}
      {nothing ? <Empty>No products or budget mentioned yet.</Empty> : null}
    </Card>
  );
}

export function NeedsCard({ needs }: { needs: ShopperProfile["needs"] }) {
  return (
    <Card>
      <CardTitle>What they need</CardTitle>
      {needs.length === 0 ? <Empty>Nothing stated yet (size, place, material, quantity).</Empty> : needs.map((n) => (
        <View key={n.key} style={styles.split}>
          <Text variant="bodyMd" tone="subdued">{needLabel(n.key)}</Text>
          <Text variant="bodyMd" weight="semibold" style={styles.value}>{n.value}{n.status === "assumed" ? " (a guess)" : ""}</Text>
        </View>
      ))}
    </Card>
  );
}

export function QuestionsCard({ questions, mood, frustrations }: { questions: ShopperProfile["questions"]; mood: string[]; frustrations: number }) {
  return (
    <Card>
      <CardTitle>Questions</CardTitle>
      {questions.length === 0 ? <Empty>No questions asked yet.</Empty> : questions.map((q) => (
        <View key={`${q.topic}-${q.stage}`} style={styles.split}>
          <Text variant="bodyMd" weight="semibold">{topicLabel(q.topic)}</Text>
          <Badge tone={badgeToneOf(stageTone(q.stage))}>{stageLabel(q.stage)}</Badge>
        </View>
      ))}
      {mood.length > 0 ? <Banner tone="warning">{`Their last message sounded: ${mood.join(", ")}.${frustrations > 1 ? ` Frustrated ${frustrations} times in this chat.` : ""}`}</Banner> : null}
    </Card>
  );
}

export function CartCard({ cart }: { cart: ShopperProfile["cart"] }) {
  return (
    <Card>
      <CardTitle>Cart</CardTitle>
      {cart.lines.length === 0 ? <Empty>The cart is empty.</Empty> : (
        <>
          {cart.lines.map((l, i) => (
            <View key={`${i}-${l.title}`} style={styles.split}>
              <Text variant="bodyMd" style={styles.value}>{`${l.qty} × ${l.title}${l.variant ? ` (${l.variant})` : ""}`}</Text>
              <Text variant="bodySm" tone="subdued">{`${l.price} ${l.currency} each`}</Text>
            </View>
          ))}
          {cart.total ? <View style={[styles.split, styles.total]}><Text variant="bodyMd" weight="semibold">Total</Text><Text variant="bodyMd" weight="semibold">{cart.total}</Text></View> : null}
        </>
      )}
    </Card>
  );
}

function OrderBlock({ order, first }: { order: ShopperOrder; first: boolean }) {
  return (
    <View style={[styles.order, !first && styles.orderRule]}>
      <View style={styles.split}>
        <Text variant="bodyMd" weight="semibold">{order.number}</Text>
        <Text variant="bodyMd" weight="semibold">{order.total}</Text>
      </View>
      <Text variant="bodySm" tone="subdued">{`Placed ${order.placed}`}</Text>
      <View style={styles.chips}>
        <Badge tone={badgeToneOf(fulfillmentTone(order.fulfillment, order.cancelled))}>{order.cancelled ? "Cancelled" : capital(order.fulfillment || "unfulfilled")}</Badge>
        {order.payment ? <Badge tone={badgeToneOf(paymentTone(order.payment))}>{capital(order.payment)}</Badge> : null}
      </View>
      {order.items.map((item) => <Text key={item} variant="bodyMd">{item}</Text>)}
      {order.tracking ? <Text variant="bodySm" tone="subdued" selectable>{`Tracking: ${order.tracking}`}</Text> : null}
    </View>
  );
}

export function OrdersCard({ orders }: { orders: ShopperProfile["orders"] }) {
  return (
    <Card>
      <CardTitle>Shopify orders</CardTitle>
      {orders.status === "unavailable" ? <Banner tone="info">Orders are not available right now. Whatzify may need permission to read orders in Shopify.</Banner> : null}
      {orders.status === "none" ? <Empty>No orders matched this phone number.</Empty> : null}
      {orders.status === "ok" ? orders.orders.map((o, i) => <OrderBlock key={o.number} order={o} first={i === 0} />) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: space.s100, paddingVertical: space.s400 },
  center: { textAlign: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s150, justifyContent: "flex-start" },
  split: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.s300 },
  value: { flexShrink: 1, textAlign: "right" },
  total: { borderTopColor: color.border, borderTopWidth: 1, paddingTop: space.s200 },
  order: { gap: space.s100 },
  orderRule: { borderTopColor: color.border, borderTopWidth: 1, paddingTop: space.s300, marginTop: space.s100 },
});
