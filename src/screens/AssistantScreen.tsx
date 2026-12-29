import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { KeyboardLift } from "../KeyboardLift";
import type { Api, AssistantData } from "../api";
import { pairMessage } from "../messages";
import { saveNotice, shortWhen } from "../pageFormat";
import type { Session } from "../session";
import { Badge, Button, Card, CardTitle, FilterPills, Row, SwitchRow, Text, TextField, color, space, type PillItem, dialog, Swap } from "../ui";
import { resumeFields, resumeHint, resumeMinutesFrom, MAX_RESUME_MINUTES, MIN_RESUME_MINUTES } from "../autoResume";
import { Header, LoadState, Notice, type Load } from "./parts";
import { AssistantSkeleton } from "./loadingShapes";
import { ResumeExceptCard } from "./ResumeExceptCard";
import { dockPad } from "./dock";

const LENGTHS: readonly PillItem[] = [{ key: "short", label: "Short" }, { key: "medium", label: "Medium" }, { key: "detailed", label: "Detailed" }];
type Props = { api: Api; session: Session; onBack?: () => void; onSignedOut: (notice: string) => void };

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

  /** Saves, then reads the page again. Gives back what went wrong, or null when it was saved. */
  const submit = async (fields: Record<string, string>): Promise<string | null> => {
    if (working.current) return "Still saving the last change. Try again in a moment.";
    working.current = true;
    setBusy(true);
    try {
      const result = await api.assistantSave(session.token, fields);
      if (!result.ok && result.reason === "unauthorized") { const why = pairMessage(result); onSignedOut(why); return why; }
      setNotice({ text: saveNotice(result), ok: result.ok });
      if (result.ok) { const fresh = await api.assistant(session.token); if (fresh.ok) setData(fresh); }
      return result.ok ? null : saveNotice(result);
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const restore = (versionId: string, version: number) =>
    dialog(`Restore version ${version}?`, "It is saved as a new version, so nothing is lost.", [
      { text: "Cancel", style: "cancel" },
      { text: "Restore", onPress: () => void submit({ intent: "restore", versionId }) },
    ]);

  return (
    <View style={styles.fill}>
      <Header title="AI assistant" subtitle={data ? `Version ${data.version}` : session.shop} onBack={onBack} />
      {notice ? <Notice text={notice.text} tone={notice.ok ? "ok" : "warn"} /> : null}
      <Swap ready={data !== null} fallback={<LoadState load={load} onRetry={() => void fetchData()} skeleton={<AssistantSkeleton />} />}>
        {data === null ? null : (
        <KeyboardLift style={styles.fill}>
          <ScrollView contentContainerStyle={[styles.body, dockPad]} keyboardShouldPersistTaps="handled">
            <BrandCard key={`b${data.storeName}`} data={data} busy={busy} onSave={(storeName) => void submit({ intent: "brand", storeName })} />
            <ResumeCard key={`r${data.autoResume}${data.autoResumeMinutes}`} data={data} busy={busy} onSave={(on, minutes) => void submit(resumeFields(on, minutes))} />
            {data.resumeExcept === null ? null : (
              <ResumeExceptCard api={api} token={session.token} chats={data.resumeExcept} busy={busy} onSave={submit} onSignedOut={() => onSignedOut(pairMessage({ ok: false, reason: "unauthorized" }))} />
            )}
            <PersonaCard key={`p${data.version}`} data={data} busy={busy} onSave={(fields) => void submit({ intent: "save", ...fields })} />
            <CardTitle>Earlier versions</CardTitle>
            <Card padded={false}>
              {data.versions.length === 0 ? <Text variant="bodySm" tone="subdued" style={styles.empty}>Nothing saved yet.</Text> : data.versions.map((v, index) => (
                <Row
                  key={v.id}
                  title={`Version ${v.version}${v.name ? ` · ${v.name}` : ""}`}
                  subtitle={shortWhen(v.at)}
                  topRight={v.version === data.version ? <Badge tone="success">Current</Badge> : <Button variant="secondary" disabled={busy} onPress={() => restore(v.id, v.version)}>Restore</Button>}
                  divider={index < data.versions.length - 1}
                />
              ))}
            </Card>
          </ScrollView>
        </KeyboardLift>
        )}
      </Swap>
    </View>
  );
}

function BrandCard({ data, busy, onSave }: { data: AssistantData; busy: boolean; onSave: (storeName: string) => void }) {
  const [name, setName] = useState(data.storeName);
  return (
    <Card>
      <CardTitle>Store name in messages</CardTitle>
      <TextField
        label="Store name" value={name} onChangeText={setName} placeholder="For example TheBrasstown" maxLength={60}
        helpText="Written in bold, exactly as you type it, in every message. Leave empty to use the store's own name."
      />
      <Button disabled={busy} onPress={() => onSave(name)}>Save store name</Button>
    </Card>
  );
}

/** After you reply in a chat the AI normally stays quiet. This brings it back for plain store questions once you have been quiet a while, and the switch turns it off again at once. */
function ResumeCard({ data, busy, onSave }: { data: AssistantData; busy: boolean; onSave: (on: boolean, minutes: number) => void }) {
  const [minutes, setMinutes] = useState(String(data.autoResumeMinutes));
  const parsed = resumeMinutesFrom(minutes);
  const changed = parsed !== null && parsed !== data.autoResumeMinutes;
  return (
    <Card>
      <CardTitle>Auto-resume after you reply</CardTitle>
      <SwitchRow
        title="Let the AI take over again" hint={resumeHint(data.autoResume, data.autoResumeMinutes)} value={data.autoResume} busy={busy}
        onToggle={() => onSave(!data.autoResume, parsed ?? data.autoResumeMinutes)}
      />
      <TextField
        label={`Quiet for (minutes, ${MIN_RESUME_MINUTES} to ${MAX_RESUME_MINUTES})`} value={minutes} onChangeText={setMinutes} maxLength={4} keyboardType="number-pad"
        error={parsed === null ? `Enter a whole number from ${MIN_RESUME_MINUTES} to ${MAX_RESUME_MINUTES}.` : undefined}
        helpText="It answers a product, its price or stock, an order or shipping. It never answers chat, buying, complaints or refunds, and it stays quiet and alerts you if it is not sure."
      />
      <Button disabled={busy || !changed} onPress={() => { if (parsed !== null) onSave(data.autoResume, parsed); }}>Save time</Button>
    </Card>
  );
}

function PersonaCard({ data, busy, onSave }: { data: AssistantData; busy: boolean; onSave: (fields: Record<string, string>) => void }) {
  const c = data.cfg;
  const [f, setF] = useState({ assistantName: c.assistantName, tone: c.tone, language: c.language, welcomeMessage: c.welcomeMessage, responseLength: c.responseLength, instructions: c.instructions, sessionIdleMinutes: String(c.sessionIdleMinutes) });
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value });
  return (
    <Card>
      <CardTitle>Assistant</CardTitle>
      <TextField label="Name" value={f.assistantName} onChangeText={set("assistantName")} maxLength={30} />
      <TextField label="Tone" value={f.tone} onChangeText={set("tone")} maxLength={120} />
      <TextField label="Language" value={f.language} onChangeText={set("language")} maxLength={60} />
      <TextField label="Welcome message (optional)" value={f.welcomeMessage} onChangeText={set("welcomeMessage")} maxLength={400} rows={3} />
      <View style={styles.lengthGroup}>
        <Text variant="bodyMd" weight="medium">Reply length</Text>
        <FilterPills items={LENGTHS} selected={f.responseLength} onSelect={(responseLength) => setF({ ...f, responseLength })} />
      </View>
      <TextField label="Instructions" value={f.instructions} onChangeText={set("instructions")} maxLength={3000} rows={8} helpText={`${f.instructions.length} of 3000`} />
      <TextField label="Forget the conversation after (minutes, 0 to 1440)" value={f.sessionIdleMinutes} onChangeText={set("sessionIdleMinutes")} maxLength={4} keyboardType="number-pad" />
      <Button variant="primary" fullWidth disabled={busy} onPress={() => onSave(f)}>{busy ? "Saving…" : "Save as a new version"}</Button>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.s400, gap: space.s300 },
  lengthGroup: { gap: space.s100 },
  empty: { padding: space.s400 },
});
