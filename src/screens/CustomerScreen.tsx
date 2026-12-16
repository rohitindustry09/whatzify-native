import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import type { Api, ShopperProfile } from "../api";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { Button, IconButton, Swap, Text, color, space } from "../ui";
import { CardsSkeleton } from "../ui/skeletons";
import { CartCard, CustomerHero, InterestCard, NeedsCard, OrdersCard, QuestionsCard } from "./CustomerSections";
import { LoadState, Notice, type Load } from "./parts";

type Props = { api: Api; session: Session; waId: string; knownName: string; onBack: () => void; onSignedOut: (notice: string) => void };

/** Everything about one customer in one place: who they are, what they like and need, their cart, and their Shopify orders. */
export function CustomerScreen({ api, session, waId, knownName, onBack, onSignedOut }: Props) {
  const [data, setData] = useState<ShopperProfile | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [missing, setMissing] = useState(false); // the server answered "no such page": it has not been updated with this feature yet
  const latest = useRef(0);
  const hasData = useRef(false);

  const fetchProfile = useCallback(async (quiet: boolean) => {
    const mine = ++latest.current;
    if (!quiet) setLoad("loading");
    const result = await api.shopper(session.token, waId);
    setRefreshing(false); // also when this answer is dropped as out of date, so the pull-to-refresh spinner never sticks
    if (mine !== latest.current) return;
    if (result.ok) { hasData.current = true; setData(result.profile); setLoad("ready"); setNotice(null); setMissing(false); return; }
    if (result.reason === "not_found" && !hasData.current) { setMissing(true); setLoad("problem"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    if (!quiet || !hasData.current) setLoad(result.reason === "network" ? "offline" : "problem");
    else setNotice("Could not refresh. Showing the last data.");
  }, [api, session.token, waId, onSignedOut]);

  useEffect(() => {
    void fetchProfile(false);
    return () => { latest.current++; };
  }, [fetchProfile]);

  const name = data?.contact.name ?? knownName;
  const waiting = (
    <View style={styles.fill}>
      <CustomerHero name={name} phone="" />
      {missing && load === "problem" ? (
        <View style={styles.missing}>
          <Text variant="headingMd" style={styles.missingText}>Details are not available yet</Text>
          <Text tone="subdued" style={styles.missingText}>The Whatzify server has no customer details page yet. It appears once the server is updated with the latest version.</Text>
          <Button onPress={() => void fetchProfile(false)}>Try again</Button>
        </View>
      ) : <LoadState load={load} onRetry={() => void fetchProfile(false)} skeleton={<CardsSkeleton cards={3} lines={3} />} />}
    </View>
  );
  return (
    <View style={styles.fill}>
      <View style={styles.bar}>
        <IconButton name="arrowLeft" label="Back to the chat" onPress={onBack} filled />
        <Text variant="headingMd" accessibilityRole="header" style={styles.barTitle}>Customer</Text>
      </View>
      <Swap ready={data !== null && load === "ready"} fallback={waiting}>
        {data === null ? null : (
          <ScrollView
            style={styles.fill} contentContainerStyle={styles.page}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void fetchProfile(true); }} />}
          >
            {notice ? <Notice text={notice} tone="warn" /> : null}
            <CustomerHero name={data.contact.name} phone={data.contact.phone} status={data.contact.status} tags={data.contact.tags} since={data.contact.since} />
            <InterestCard interest={data.interest} />
            <NeedsCard needs={data.needs} />
            <QuestionsCard questions={data.questions} mood={data.interest.mood} frustrations={data.interest.frustrations} />
            <CartCard cart={data.cart} />
            <OrdersCard orders={data.orders} />
          </ScrollView>
        )}
      </Swap>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  bar: { flexDirection: "row", alignItems: "center", gap: space.s300, paddingHorizontal: space.s300, paddingVertical: space.s200, backgroundColor: color.bgSurface, borderBottomColor: color.border, borderBottomWidth: 1 },
  barTitle: { flex: 1 },
  page: { padding: space.s400, paddingBottom: space.s800, gap: space.s300 },
  missing: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s600, gap: space.s300 },
  missingText: { textAlign: "center" },
});
