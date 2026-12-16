import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api, AssistantData } from "../api";
import { pairMessage } from "../messages";
import { saveNotice, shortWhen } from "../pageFormat";
import type { Session } from "../session";
import { colors, space } from "../theme";
import { Header, LoadState, Notice, common, type Load } from "./parts";

const LENGTHS = ["short", "medium", "detailed"] as const;
type Props = { api: Api; session: Session; onBack: () => void; onSignedOut: (notice: string) => void };

/** The AI assistant's name, tone and instructions, kept as numbered versions you can go back to. */
export function AssistantScreen({ api, session, onBack, onSignedOut }: Props) {
  const [data, setData] = useState<AssistantData | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  const fetchData = useCallback(async () => {
    setLoad("loading");
    const result = await api.assistant(session.token);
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
      const result = await api.assistantSave(session.token, fields);
      if (!result.ok && result.reason === "unauthorized") { onSignedOut(pairMessage(result)); return; }
      setNotice({ text: saveNotice(result), ok: result.ok });
      if (result.ok) { const fresh = await api.assistant(session.token); if (fresh.ok) setData(fresh); }
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={common.fill}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}><Text style={styles.backText}>‹ More</Text></Pressable>
      <Header title="AI assistant" subtitle={data ? `Version ${data.version}` : session.shop} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      {data === null ? <LoadState load={load} onRetry={() => void fetchData()} /> : (
        <KeyboardAvoidingView style={common.fill} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <BrandCard key={`b${data.storeName}`} data={data} busy={busy} onSave={(storeName) => void submit({ intent: "brand", storeName })} />
            <PersonaCard key={`p${data.version}`} data={data} busy={busy} onSave={(fields) => void submit({ intent: "save", ...fields })} />
            <View style={common.card}>
              <Text style={styles.sub}>Earlier versions</Text>
              {data.versions.length === 0 ? <Text style={styles.hint}>Nothing saved yet.</Text> : data.versions.map((v) => (
                <View key={v.id} style={styles.versionRow}>
                  <Text style={styles.versionText}>Version {v.version}{v.name ? ` · ${v.name}` : ""}{"\n"}<Text style={styles.hint}>{shortWhen(v.at)}</Text></Text>
                  {v.version === data.version ? <Text style={styles.hint}>current</Text> : (
                    <Pressable disabled={busy} onPress={() => Alert.alert(`Restore version ${v.version}?`, "It is saved as a new version, so nothing is lost.", [{ text: "Cancel", style: "cancel" }, { text: "Restore", onPress: () => void submit({ intent: "restore", versionId: v.id }) }])} accessibilityRole="button" style={({ pressed }) => [common.button, busy && common.disabled, pressed && common.pressed]}>
                      <Text style={common.buttonText}>Restore</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function BrandCard({ data, busy, onSave }: { data: AssistantData; busy: boolean; onSave: (storeName: string) => void }) {
  const [name, setName] = useState(data.storeName);
  return (
    <View style={common.card}>
      <Text style={styles.sub}>Store name in messages</Text>
      <Text style={styles.hint}>Written in bold, exactly as you type it, in every message. Leave empty to use the store's own name.</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="For example TheBrasstown" placeholderTextColor={colors.muted} maxLength={60} accessibilityLabel="Store name" />
      <Pressable disabled={busy} onPress={() => onSave(name)} accessibilityRole="button" style={({ pressed }) => [common.button, busy && common.disabled, pressed && common.pressed]}><Text style={common.buttonText}>Save store name</Text></Pressable>
    </View>
  );
}

function PersonaCard({ data, busy, onSave }: { data: AssistantData; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const c = data.cfg;
  const [f, setF] = useState({ assistantName: c.assistantName, tone: c.tone, language: c.language, welcomeMessage: c.welcomeMessage, responseLength: c.responseLength, instructions: c.instructions, sessionIdleMinutes: String(c.sessionIdleMinutes) });
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value });
  return (
    <View style={common.card}>
      <Text style={styles.sub}>Assistant</Text>
      <Field label="Name" value={f.assistantName} onChange={set("assistantName")} max={30} />
      <Field label="Tone" value={f.tone} onChange={set("tone")} max={120} />
      <Field label="Language" value={f.language} onChange={set("language")} max={60} />
      <Field label="Welcome message (optional)" value={f.welcomeMessage} onChange={set("welcomeMessage")} max={400} multiline />
      <Text style={styles.label}>Reply length</Text>
      <View style={styles.chips}>
        {LENGTHS.map((l) => (
          <Pressable key={l} onPress={() => setF({ ...f, responseLength: l })} accessibilityRole="button" accessibilityState={{ selected: f.responseLength === l }} style={[styles.chip, f.responseLength === l && styles.chipOn]}>
            <Text style={[styles.chipText, f.responseLength === l && styles.chipTextOn]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Instructions" value={f.instructions} onChange={set("instructions")} max={3000} multiline tall />
      <Field label="Forget the conversation after (minutes, 0 to 1440)" value={f.sessionIdleMinutes} onChange={set("sessionIdleMinutes")} max={4} numeric />
      <Pressable disabled={busy} onPress={() => onSave(f)} accessibilityRole="button" style={({ pressed }) => [common.button, common.buttonPrimary, busy && common.disabled, pressed && common.pressed]}>
        <Text style={[common.buttonText, common.buttonTextPrimary]}>{busy ? "Saving…" : "Save as a new version"}</Text>
      </Pressable>
    </View>
  );
}

function Field({ label, value, onChange, max, multiline, tall, numeric }: { label: string; value: string; onChange: (v: string) => void; max: number; multiline?: boolean; tall?: boolean; numeric?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, multiline && styles.multi, tall && styles.tall]} value={value} onChangeText={onChange} maxLength={max} multiline={multiline} keyboardType={numeric ? "number-pad" : "default"} textAlignVertical={multiline ? "top" : "center"} placeholderTextColor={colors.muted} accessibilityLabel={label} />
      {tall ? <Text style={styles.hint}>{value.length} of {max}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.m, paddingTop: space.s },
  backText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  body: { padding: space.m, gap: space.m },
  sub: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  hint: { color: colors.muted, fontSize: 12 },
  field: { gap: 4 },
  label: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  input: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingHorizontal: space.m, paddingVertical: 10, fontSize: 15, color: colors.ink },
  multi: { minHeight: 80 },
  tall: { minHeight: 180 },
  chips: { flexDirection: "row", gap: space.s },
  chip: { borderRadius: 16, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600", textTransform: "capitalize" },
  chipTextOn: { color: colors.accentInk },
  versionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.m, paddingVertical: 6 },
  versionText: { color: colors.ink, fontSize: 14, flex: 1 },
});
