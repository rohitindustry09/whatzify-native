import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, CardTitle, FilterPills, SwitchRow, Tabs, Text, TextField, color, space, type PillItem, type TabItem, dialog, Swap } from "../ui";
import { KeyboardLift } from "../KeyboardLift";
import type { Api, AutomationLog, AutomationRule, AutomationsData } from "../api";
import { pairMessage } from "../messages";
import { saveNotice, shortWhen } from "../pageFormat";
import type { Session } from "../session";
import { Header, LoadState, Notice, Pill, type Load } from "./parts";
import { CardsSkeleton } from "../ui/skeletons";
import { dockPad } from "./dock";

type Tab = "orders" | "chat" | "audience" | "activity";
const TABS: readonly TabItem[] = [{ key: "orders", label: "Order messages" }, { key: "chat", label: "Chat messages" }, { key: "audience", label: "Who receives" }, { key: "activity", label: "Activity" }];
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

  const on = data ? data.rules.filter((r) => r.enabled).length : 0;
  return (
    <View style={styles.fill}>
      <Header title="Automations" subtitle={data ? `${on} of ${data.rules.length} on` : session.shop} onBack={onBack} />
      <Tabs items={TABS} selected={tab} onSelect={(key) => setTab(key as Tab)} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => { setLoad("loading"); void fetchData(); }} skeleton={<CardsSkeleton cards={3} lines={3} />} />}>
        {data === null ? null : (
        <KeyboardLift style={styles.fill}>
          <ScrollView contentContainerStyle={[styles.body, dockPad]} keyboardShouldPersistTaps="handled">
            {tab === "orders" ? data.rules.map((r) => <RuleCard key={`${r.kind}${r.enabled}${r.template}`} rule={r} busy={busy} onSave={(fields) => void submit({ intent: "save", kind: r.kind, ...fields })} />) : null}
            {tab === "chat" ? (
              <>
                <TemplateCard key={`w${data.chat.welcome}`} title="Welcome message" value={data.chat.welcome} fallback={data.chat.welcomeDefault} busy={busy} onSave={(text) => void submit({ intent: "welcome", text })} />
                <TemplateCard key={`d${data.chat.detailsTemplate}`} title="Product details message" value={data.chat.detailsTemplate} fallback={data.chat.detailsDefault} busy={busy} onSave={(text) => void submit({ intent: "details", text })} />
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

function RuleCard({ rule, busy, onSave }: { rule: AutomationRule; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [template, setTemplate] = useState(rule.template);
  return (
    <Card padded={false}>
      <SwitchRow title={rule.title} hint={rule.when} value={enabled} onToggle={() => setEnabled(!enabled)} />
      <View style={styles.cardBody}>
        <TextField label="Wording" value={template} onChangeText={setTemplate} rows={5} maxLength={1000} helpText={`You can use: ${rule.vars.map((v) => `{{${v}}}`).join("  ")}`} accessibilityLabel={`${rule.title} wording`} />
        <View style={styles.row}>
          <View style={styles.flex}><Button fullWidth disabled={busy} onPress={() => setTemplate(rule.defaultTemplate)}>Built-in wording</Button></View>
          <View style={styles.flex}><Button variant="primary" fullWidth disabled={busy} onPress={() => onSave({ template, ...(enabled ? { enabled: "on" } : {}) })}>Save</Button></View>
        </View>
      </View>
    </Card>
  );
}

function TemplateCard({ title, value, fallback, busy, onSave }: { title: string; value: string; fallback: string; busy: boolean; onSave: (text: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <TextField value={text} onChangeText={setText} rows={6} maxLength={1200} accessibilityLabel={title} />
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
  flex: { flex: 1 },
  rule: { height: 1, backgroundColor: color.border },
  empty: { textAlign: "center", marginTop: space.s800 },
});
