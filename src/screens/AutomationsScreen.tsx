import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import type { Api, AutomationLog, AutomationRule, AutomationsData } from "../api";
import { pairMessage } from "../messages";
import { saveNotice, shortWhen } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, Pill, common, type Load } from "./parts";

type Tab = "orders" | "chat" | "audience" | "activity";
const TABS: { key: Tab; label: string }[] = [{ key: "orders", label: "Order messages" }, { key: "chat", label: "Chat messages" }, { key: "audience", label: "Who receives" }, { key: "activity", label: "Activity" }];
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
    <View style={common.fill}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}><Text style={styles.backText}>‹ More</Text></Pressable>
      <Header title="Automations" subtitle={data ? `${on} of ${data.rules.length} on` : session.shop} />
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }} style={[styles.tab, tab === t.key && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {data === null ? <LoadState load={load} onRetry={() => { setLoad("loading"); void fetchData(); }} /> : (
        <KeyboardAvoidingView style={common.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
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
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function RuleCard({ rule, busy, onSave }: { rule: AutomationRule; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [template, setTemplate] = useState(rule.template);
  return (
    <View style={common.card}>
      <View style={styles.row}>
        <View style={styles.flex}><Text style={styles.sub}>{rule.title}</Text><Text style={styles.hint}>{rule.when}</Text></View>
        <Switch value={enabled} onValueChange={setEnabled} accessibilityLabel={`${rule.title} on or off`} trackColor={{ true: colors.accent }} />
      </View>
      <TextInput style={styles.template} value={template} onChangeText={setTemplate} multiline maxLength={1000} textAlignVertical="top" accessibilityLabel={`${rule.title} wording`} />
      <Text style={styles.hint}>You can use: {rule.vars.map((v) => `{{${v}}}`).join("  ")}</Text>
      <View style={styles.row}>
        <Pressable disabled={busy} onPress={() => setTemplate(rule.defaultTemplate)} accessibilityRole="button" style={({ pressed }) => [common.button, styles.flex, pressed && common.pressed]}><Text style={common.buttonText}>Built-in wording</Text></Pressable>
        <Pressable disabled={busy} onPress={() => onSave({ template, ...(enabled ? { enabled: "on" } : {}) })} accessibilityRole="button" style={({ pressed }) => [common.button, common.buttonPrimary, styles.flex, busy && common.disabled, pressed && common.pressed]}><Text style={[common.buttonText, common.buttonTextPrimary]}>Save</Text></Pressable>
      </View>
    </View>
  );
}

function TemplateCard({ title, value, fallback, busy, onSave }: { title: string; value: string; fallback: string; busy: boolean; onSave: (text: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <View style={common.card}>
      <Text style={styles.sub}>{title}</Text>
      <TextInput style={styles.template} value={text} onChangeText={setText} multiline maxLength={1200} textAlignVertical="top" accessibilityLabel={title} />
      <View style={styles.row}>
        <Pressable disabled={busy} onPress={() => setText(fallback)} accessibilityRole="button" style={({ pressed }) => [common.button, styles.flex, pressed && common.pressed]}><Text style={common.buttonText}>Built-in wording</Text></Pressable>
        <Pressable disabled={busy} onPress={() => onSave(text)} accessibilityRole="button" style={({ pressed }) => [common.button, common.buttonPrimary, styles.flex, busy && common.disabled, pressed && common.pressed]}><Text style={[common.buttonText, common.buttonTextPrimary]}>Save</Text></Pressable>
      </View>
    </View>
  );
}

function AudienceCard({ audience, busy, onSave }: { audience: AutomationsData["audience"]; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const [mode, setMode] = useState(audience.mode === "selected" ? "selected" : "all");
  const [numbers, setNumbers] = useState(audience.numbersText);
  const [chat, setChat] = useState(audience.applyToChat);
  return (
    <View style={common.card}>
      <Text style={styles.sub}>Who receives messages</Text>
      <View style={styles.row}>
        {([["all", "All customers"], ["selected", "Only specific numbers"]] as const).map(([key, label]) => (
          <Pressable key={key} onPress={() => setMode(key)} accessibilityRole="button" accessibilityState={{ selected: mode === key }} style={[styles.chip, styles.flex, mode === key && styles.chipOn]}>
            <Text style={[styles.chipText, mode === key && styles.chipTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.hint}>Choose specific numbers to test safely. Everyone else is left alone, and their orders are logged as skipped.</Text>
      {mode === "selected" ? <TextInput style={styles.template} value={numbers} onChangeText={setNumbers} multiline placeholder={"+919876543210\n+14155550123"} placeholderTextColor={colors.muted} autoCorrect={false} keyboardType="phone-pad" textAlignVertical="top" accessibilityLabel="Allowed numbers, one per line" /> : null}
      <View style={styles.row}>
        <Text style={[styles.hint, styles.flex]}>Also apply to chat replies</Text>
        <Switch value={chat} onValueChange={setChat} accessibilityLabel="Also apply to chat replies" trackColor={{ true: colors.accent }} />
      </View>
      <Pressable disabled={busy} onPress={() => onSave({ mode, numbers: mode === "selected" ? numbers : "", ...(chat ? { applyToChat: "on" } : {}) })} accessibilityRole="button" style={({ pressed }) => [common.button, common.buttonPrimary, busy && common.disabled, pressed && common.pressed]}>
        <Text style={[common.buttonText, common.buttonTextPrimary]}>Save</Text>
      </Pressable>
    </View>
  );
}

function Activity({ logs, busy, onRetry }: { logs: AutomationLog[]; busy: boolean; onRetry: (id: string) => void }) {
  if (logs.length === 0) return <Text style={styles.hint}>Nothing sent yet.</Text>;
  return (
    <>
      {logs.map((l) => (
        <View key={l.id} style={common.card}>
          <View style={styles.row}>
            <Text style={[styles.sub, styles.flex]}>{l.title}{l.order ? ` · ${l.order}` : ""}</Text>
            <Pill tone={l.status === "SENT" ? "ok" : l.status === "FAILED" ? "bad" : "warn"}>{l.status.toLowerCase()}</Pill>
          </View>
          <Text style={styles.hint}>{shortWhen(l.at)}{l.to ? ` · +${l.to}` : ""}</Text>
          {l.detail ? <Text style={styles.hint}>{l.detail}</Text> : null}
          {l.status === "FAILED" ? (
            <Pressable disabled={busy} onPress={() => Alert.alert("Send this message again?", "The customer will get the same message.", [{ text: "Cancel", style: "cancel" }, { text: "Send", onPress: () => onRetry(l.id) }])} accessibilityRole="button" style={({ pressed }) => [common.button, busy && common.disabled, pressed && common.pressed]}>
              <Text style={common.buttonText}>Send again</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.m, paddingTop: space.s },
  backText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  tabs: { flexDirection: "row", paddingHorizontal: space.m, paddingVertical: space.s, gap: 6, backgroundColor: colors.card, borderBottomColor: colors.line, borderBottomWidth: 1 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center" },
  tabOn: { backgroundColor: colors.okSoft },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: "700", textAlign: "center" },
  tabTextOn: { color: colors.accent },
  body: { padding: space.m, gap: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.s },
  flex: { flex: 1 },
  sub: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  hint: { color: colors.muted, fontSize: 12 },
  template: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 10, padding: space.m, minHeight: 140, fontSize: 14, color: colors.ink },
  chip: { borderRadius: 12, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 10, alignItems: "center", backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600", textAlign: "center" },
  chipTextOn: { color: colors.accentInk },
});
