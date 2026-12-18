import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, CardTitle, FilterPills, SwitchRow, Tabs, Text, TextField, color, space, type PillItem, type TabItem, dialog, Swap } from "../ui";
import { KeyboardLift } from "../KeyboardLift";
import type { Api, AutomationCart, AutomationLog, AutomationRule, AutomationsData } from "../api";
import { DELAY_UNITS, checkReminders, hourText, rowsFromMinutes, type DelayUnit, type ReminderRow } from "../cartTimes";
import { pairMessage } from "../messages";
import { saveNotice, shortWhen } from "../pageFormat";
import { CART_SAMPLE, storeNameOf } from "../templatePreview";
import { WhatsAppPreview } from "./WhatsAppPreview";
import type { Session } from "../session";
import { Header, LoadState, Notice, Pill, type Load } from "./parts";
import { CardsSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

type Tab = "orders" | "cart" | "chat" | "audience" | "activity";
const TAB_LABELS: Record<Tab, string> = { orders: "Order messages", cart: "Cart reminders", chat: "Chat messages", audience: "Who receives", activity: "Activity" };
/** The Cart reminders tab only appears when the server offers it, so an older server never shows a tab that cannot save. */
const tabsFor = (hasCart: boolean): readonly TabItem[] => (Object.keys(TAB_LABELS) as Tab[]).filter((k) => k !== "cart" || hasCart).map((key) => ({ key, label: TAB_LABELS[key] }));
type Props = { api: Api; session: Session; onBack: () => void; onSignedOut: (notice: string) => void };

/** The order messages, the chat wording, who gets them, and what was sent. Sending a test to a typed number stays in Shopify admin. */
export function AutomationsScreen({ api, session, onBack, onSignedOut }: Props) {
  const [data, setData] = useState<AutomationsData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [tab, setTab] = useState<Tab>("orders");
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  const fetchData = useCallback(async () => {
    const result = await api.automations(session.token);
    if (result.ok) { setData(result); setLoad("ready"); return; }
    if (result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
    setLoad(result.reason === "network" ? "offline" : "problem");
  }, [api, session.token, onSignedOut]);
  useEffect(() => { void fetchData(); }, [fetchData]);

  const submit = async (fields: Record<string, string>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      const result = await api.automationsAction(session.token, fields);
      if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      setNotice({ text: saveNotice(result), ok: result.ok });
      if (result.ok) await fetchData();
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const store = storeNameOf(session.shop);
  const on = data ? data.rules.filter((r) => r.enabled).length + (data.cart?.enabled ? 1 : 0) : 0;
  const total = data ? data.rules.length + (data.cart ? 1 : 0) : 0;
  return (
    <View style={styles.fill}>
      <Header title="Automations" subtitle={data ? `${on} of ${total} on` : session.shop} onBack={onBack} />
      <Tabs items={tabsFor(data?.cart != null)} selected={tab} onSelect={(key) => setTab(key as Tab)} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => { setLoad("loading"); void fetchData(); }} skeleton={<CardsSkeleton cards={3} lines={3} />} />}>
        {data === null ? null : (
        <KeyboardLift style={styles.fill}>
          <ScrollView contentContainerStyle={[styles.body, dockPad]} keyboardShouldPersistTaps="handled">
            {tab === "orders" ? data.rules.map((r) => <RuleCard key={`${r.kind}${r.enabled}${r.template}`} rule={r} store={store} busy={busy} onSave={(fields) => void submit({ intent: "save", kind: r.kind, ...fields })} />) : null}
            {tab === "cart" && data.cart ? <CartCard key={`${data.cart.enabled}${data.cart.template}${data.cart.delays.join()}${data.cart.fromHour}${data.cart.toHour}`} cart={data.cart} store={store} busy={busy} onSave={(fields) => void submit({ intent: "cart", ...fields })} /> : null}
            {tab === "chat" ? (
              <>
                <TemplateCard key={`w${data.chat.welcome}`} title="Welcome message" value={data.chat.welcome} fallback={data.chat.welcomeDefault} store={store} busy={busy} onSave={(text) => void submit({ intent: "welcome", text })} />
                <TemplateCard key={`d${data.chat.detailsTemplate}`} title="Product details message" value={data.chat.detailsTemplate} fallback={data.chat.detailsDefault} store={store} busy={busy} onSave={(text) => void submit({ intent: "details", text })} />
              </>
            ) : null}
            {tab === "audience" ? <AudienceCard key={`${data.audience.mode}${data.audience.numbersText}${data.audience.applyToChat}`} audience={data.audience} busy={busy} onSave={(fields) => void submit({ intent: "audience", ...fields })} /> : null}
            {tab === "activity" ? <Activity logs={data.logs} busy={busy} onRetry={(id) => void submit({ intent: "retry", logId: id })} /> : null}
          </ScrollView>
        </KeyboardLift>
        )}
      </Swap>
    </View>
  );
}

function RuleCard({ rule, store, busy, onSave }: { rule: AutomationRule; store: string; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [template, setTemplate] = useState(rule.template);
  return (
    <Card padded={false}>
      <SwitchRow title={rule.title} hint={rule.when} value={enabled} onToggle={() => setEnabled(!enabled)} />
      <View style={styles.cardBody}>
        <TextField label="Wording" value={template} onChangeText={setTemplate} rows={5} maxLength={1000} helpText={`You can use: ${rule.vars.map((v) => `{{${v}}}`).join("  ")}`} accessibilityLabel={`${rule.title} wording`} />
        <WhatsAppPreview template={template} fallback={rule.defaultTemplate} store={store} />
        <View style={styles.row}>
          <View style={styles.flex}><Button fullWidth disabled={busy} onPress={() => setTemplate(rule.defaultTemplate)}>Built-in wording</Button></View>
          <View style={styles.flex}><Button variant="primary" fullWidth disabled={busy} onPress={() => onSave({ template, ...(enabled ? { enabled: "on" } : {}) })}>Save</Button></View>
        </View>
      </View>
    </Card>
  );
}

/** The abandoned-cart reminders: on or off, one to three times, the hours messages may go out, and the wording. */
function CartCard({ cart, store, busy, onSave }: { cart: AutomationCart; store: string; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [enabled, setEnabled] = useState(cart.enabled);
  const [rows, setRows] = useState<ReminderRow[]>(() => rowsFromMinutes(cart.delays));
  const [from, setFrom] = useState(String(cart.fromHour));
  const [to, setTo] = useState(String(cart.toHour));
  const [template, setTemplate] = useState(cart.template);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (i: number, next: Partial<ReminderRow>) => { setProblem(null); setRows((all) => all.map((r, at) => (at === i ? { ...r, ...next } : r))); };

  const save = () => {
    const times = checkReminders(rows, cart.limits);
    if (!times.ok) { setProblem(times.message); return; }
    const fromHour = hourText(from);
    const toHour = hourText(to);
    if (fromHour === null || toHour === null) { setProblem("Choose sending hours between 0 and 23."); return; }
    if (fromHour === toHour) { setProblem("Choose a start hour and an end hour that are different."); return; }
    setProblem(null);
    onSave({ template, delays: times.text, fromHour: String(fromHour), toHour: String(toHour), ...(enabled ? { enabled: "on" } : {}) });
  };

  return (
    <Card padded={false}>
      <SwitchRow title={cart.title} hint={cart.when} value={enabled} onToggle={() => setEnabled(!enabled)} />
      <View style={styles.rule} />
      <View style={styles.cardBody}>
        <CardTitle>When to remind</CardTitle>
        {rows.map((r, i) => (
          <View key={i} style={styles.reminder}>
            <View style={styles.row}>
              <Text variant="bodyMd" weight="semibold" style={styles.flex}>Reminder {i + 1} after</Text>
              {rows.length > 1 ? <Button disabled={busy} onPress={() => { setProblem(null); setRows((all) => all.filter((_, at) => at !== i)); }}>Remove</Button> : null}
            </View>
            <View style={styles.row}>
              <TextField value={r.value} onChangeText={(value) => change(i, { value })} keyboardType="number-pad" maxLength={5} style={styles.amount} accessibilityLabel={`Reminder ${i + 1} time`} />
              <View style={styles.flex}><FilterPills compact items={UNIT_PILLS} selected={r.unit} onSelect={(unit) => change(i, { unit: unit as DelayUnit })} /></View>
            </View>
          </View>
        ))}
        {rows.length < cart.limits.maxReminders ? <Button disabled={busy} onPress={() => { setProblem(null); setRows((all) => [...all, { value: "1", unit: "days" }]); }}>Add a reminder</Button> : null}
        <Text variant="bodySm" tone="subdued">Counted from the last time the customer touched their checkout. Each time can be {cart.limits.minMinutes} minutes to {Math.round(cart.limits.maxMinutes / 1440)} days.</Text>
      </View>
      <View style={styles.rule} />
      <View style={styles.cardBody}>
        <CardTitle>Sending hours</CardTitle>
        <View style={styles.row}>
          <View style={styles.flex}><TextField label="From (0 to 23)" value={from} onChangeText={(t) => { setProblem(null); setFrom(t); }} keyboardType="number-pad" maxLength={2} accessibilityLabel="Start hour" /></View>
          <View style={styles.flex}><TextField label="Until (0 to 23)" value={to} onChangeText={(t) => { setProblem(null); setTo(t); }} keyboardType="number-pad" maxLength={2} accessibilityLabel="End hour" /></View>
        </View>
        <Text variant="bodySm" tone="subdued">Store time. A reminder that comes due outside these hours waits for the morning.</Text>
      </View>
      <View style={styles.rule} />
      <View style={styles.cardBody}>
        <TextField label="Wording" value={template} onChangeText={setTemplate} rows={7} maxLength={1000} helpText={`You can use: ${cart.vars.map((v) => `{{${v}}}`).join("  ")}`} accessibilityLabel="Cart reminder wording" />
        <WhatsAppPreview template={template} fallback={cart.defaultTemplate} store={store} extra={CART_SAMPLE} />
        {problem ? <Notice text={problem} tone="warn" /> : null}
        <View style={styles.row}>
          <View style={styles.flex}><Button fullWidth disabled={busy} onPress={() => setTemplate(cart.defaultTemplate)}>Built-in wording</Button></View>
          <View style={styles.flex}><Button variant="primary" fullWidth disabled={busy} onPress={save}>Save</Button></View>
        </View>
        <Text variant="bodySm" tone="subdued">Only customers who left a checkout with their phone number are reminded, once per reminder, and one number gets at most one every 6 hours and three a week. Nobody who ordered afterwards is messaged. Turn this on only if your customers agreed to hear from you on WhatsApp; the built-in wording ends with a STOP line.</Text>
      </View>
    </Card>
  );
}

const UNIT_LABELS: Record<DelayUnit, string> = { minutes: "Mins", hours: "Hours", days: "Days" }; // short, so all three fit beside the number
const UNIT_PILLS: readonly PillItem[] = DELAY_UNITS.map((u) => ({ key: u, label: UNIT_LABELS[u] }));

function TemplateCard({ title, value, fallback, store, busy, onSave }: { title: string; value: string; fallback: string; store: string; busy: boolean; onSave: (text: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <TextField value={text} onChangeText={setText} rows={6} maxLength={1200} accessibilityLabel={title} />
      <WhatsAppPreview template={text} fallback={fallback} store={store} />
      <View style={styles.row}>
        <View style={styles.flex}><Button fullWidth disabled={busy} onPress={() => setText(fallback)}>Built-in wording</Button></View>
        <View style={styles.flex}><Button variant="primary" fullWidth disabled={busy} onPress={() => onSave(text)}>Save</Button></View>
      </View>
    </Card>
  );
}

const AUDIENCE_MODES: readonly PillItem[] = [{ key: "all", label: "All customers" }, { key: "selected", label: "Only specific numbers" }];

function AudienceCard({ audience, busy, onSave }: { audience: AutomationsData["audience"]; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [mode, setMode] = useState(audience.mode === "selected" ? "selected" : "all");
  const [numbers, setNumbers] = useState(audience.numbersText);
  const [chat, setChat] = useState(audience.applyToChat);
  return (
    <Card padded={false}>
      <View style={styles.cardBody}>
        <CardTitle>Who receives messages</CardTitle>
        <FilterPills items={AUDIENCE_MODES} selected={mode} onSelect={setMode} />
        <Text variant="bodySm" tone="subdued">Choose specific numbers to test safely. Everyone else is left alone, and their orders are logged as skipped.</Text>
        {mode === "selected" ? (
          <TextField value={numbers} onChangeText={setNumbers} rows={4} placeholder={"+919876543210\n+14155550123"} autoCorrect={false} keyboardType="phone-pad" accessibilityLabel="Allowed numbers, one per line" />
        ) : null}
      </View>
      <View style={styles.rule} />
      <SwitchRow title="Also apply to chat replies" hint="The same list decides who the assistant answers." value={chat} onToggle={() => setChat(!chat)} />
      <View style={styles.cardBody}>
        <Button variant="primary" fullWidth disabled={busy} onPress={() => onSave({ mode, numbers: mode === "selected" ? numbers : "", ...(chat ? { applyToChat: "on" } : {}) })}>Save</Button>
      </View>
    </Card>
  );
}

function Activity({ logs, busy, onRetry }: { logs: AutomationLog[]; busy: boolean; onRetry: (id: string) => void }) {
  if (logs.length === 0) return <Text tone="subdued" style={styles.empty}>Nothing sent yet.</Text>;
  return (
    <>
      {logs.map((l) => (
        <Card key={l.id}>
          <View style={styles.row}>
            <Text variant="bodyMd" weight="semibold" style={styles.flex}>{l.title}{l.order ? ` · ${l.order}` : ""}</Text>
            <Pill tone={l.status === "SENT" ? "ok" : l.status === "FAILED" ? "bad" : "warn"}>{l.status.toLowerCase()}</Pill>
          </View>
          <Text variant="bodySm" tone="subdued">{shortWhen(l.at)}{l.to ? ` · +${l.to}` : ""}</Text>
          {l.detail ? <Text variant="bodySm" tone="subdued">{l.detail}</Text> : null}
          {l.status === "FAILED" ? (
            <Button disabled={busy} onPress={() => dialog("Send this message again?", "The customer will get the same message.", [{ text: "Cancel", style: "cancel" }, { text: "Send", onPress: () => onRetry(l.id) }])}>Send again</Button>
          ) : null}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.s400, gap: space.s300 },
  cardBody: { padding: space.s400, gap: space.s300 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  flex: { flex: 1, minWidth: 0 }, // minWidth 0 lets a text box beside another shrink instead of keeping its default width
  rule: { height: 1, backgroundColor: color.border },
  reminder: { gap: space.s200 },
  amount: { width: 76 },
  empty: { textAlign: "center", marginTop: space.s800 },
});
