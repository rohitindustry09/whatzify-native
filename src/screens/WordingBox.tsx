import { useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Bone, Button, FadeIn, IconButton, Loading, Text, TextField, color, radius, space } from "../ui";
import type { Api } from "../api";
import type { IdeaKind, TemplateIdea } from "../templateIdeas";
import { previewText } from "../templatePreview";
import { useTemplateIdeas } from "../useTemplateIdeas";
import { WhatsAppBubble, WhatsAppPreview } from "./WhatsAppPreview";

/** What every wording box needs besides its own text: who is asking, and what fills the previews. */
export type WordingTools = { api: Api; token: string; store: string; onSignedOut: (notice: string) => void };

type Props = {
  tools: WordingTools; kind: IdeaKind; value: string; onChange: (text: string) => void;
  /** The built-in wording, previewed while the box is empty. */
  fallback: string;
  samples: Record<string, string>; rows: number; maxLength: number; name: string; label?: string; helpText?: string;
};

/** A message's wording: the box, the AI's ideas for it, and how it will look in WhatsApp. An idea only fills the box; Save keeps it. */
export function WordingBox({ tools, kind, value, onChange, fallback, samples, rows, maxLength, name, label, helpText }: Props) {
  const ideas = useTemplateIdeas(tools.api, tools.token, kind, value.trim() ? value : fallback, tools.onSignedOut);
  const [used, setUsed] = useState<{ style: string; before: string } | null>(null);
  const use = (idea: TemplateIdea) => { setUsed({ style: idea.style, before: value }); onChange(idea.text); ideas.close(); };
  return (
    <>
      <TextField label={label} value={value} onChangeText={(text) => { setUsed(null); onChange(text); }} rows={rows} maxLength={maxLength} helpText={helpText} accessibilityLabel={name} />
      {used ? (
        <View style={styles.used} accessibilityLiveRegion="polite">
          <Text variant="bodySm" style={styles.flex}>“{used.style}” is in the box. Press Save to use it.</Text>
          <Button variant="tertiary" icon="undo" onPress={() => { onChange(used.before); setUsed(null); }}>Undo</Button>
        </View>
      ) : null}
      {ideas.open ? (
        <IdeasTray ideas={ideas} store={tools.store} samples={samples} onUse={use} />
      ) : (
        <Button icon="magic" fullWidth onPress={ideas.show} accessibilityLabel={`Suggest wordings for: ${name}`}>Suggest 3 wordings</Button>
      )}
      <WhatsAppPreview template={value} fallback={fallback} store={tools.store} extra={samples} />
    </>
  );
}

const CARD_MAX = 320;
const CARD_SHARE = 0.72; // the next idea peeks in at the edge, so it is clear there are more to swipe to

function IdeasTray({ ideas, store, samples, onUse }: { ideas: ReturnType<typeof useTemplateIdeas>; store: string; samples: Record<string, string>; onUse: (idea: TemplateIdea) => void }) {
  const width = Math.min(CARD_MAX, Math.round(useWindowDimensions().width * CARD_SHARE));
  return (
    <View style={styles.tray} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="bodyMd" weight="semibold">{ideas.loading ? "Writing 3 ideas for your store…" : "Ideas for this message"}</Text>
          <Text variant="bodySm" tone="subdued">{ideas.loading ? "This can take up to a minute." : "Swipe to compare. Nothing changes until you press Save."}</Text>
        </View>
        {ideas.loading ? null : <IconButton name="refresh" label="Show 3 different ideas" onPress={ideas.ask} />}
        <IconButton name="x" label="Close the ideas" onPress={ideas.close} />
      </View>
      {ideas.error ? <Text variant="bodySm" tone="critical" style={styles.pad}>{ideas.error}</Text> : null}
      {ideas.loading ? (
        <Loading style={styles.loading}>
          <View style={styles.row}>
            {[0, 1].map((i) => <View key={i} style={[styles.card, { width }]}><Bone w="50%" h={14} /><Bone h={190} r={radius.r300} /><Bone h={36} /></View>)}
          </View>
        </Loading>
      ) : ideas.ideas.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width + space.s300} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
          {ideas.ideas.map((idea) => (
            <FadeIn key={idea.text} style={[styles.card, { width }]}>
              <Text variant="bodySm" weight="semibold">{idea.style}</Text>
              <WhatsAppBubble text={previewText(idea.text, store, samples)} style={styles.flex} />
              <Button fullWidth onPress={() => onUse(idea)} accessibilityLabel={`Use this wording: ${idea.style}`}>Use this</Button>
            </FadeIn>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  used: { flexDirection: "row", alignItems: "center", gap: space.s200, paddingLeft: space.s300, borderRadius: radius.r200, backgroundColor: color.bgSurfaceSecondary },
  tray: { gap: space.s200, paddingVertical: space.s300, borderRadius: radius.r300, borderWidth: 1, borderColor: color.border, backgroundColor: color.bgSurfaceSecondary, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", paddingLeft: space.s300, paddingRight: space.s100 },
  pad: { paddingHorizontal: space.s300 },
  loading: { flexGrow: 0 },
  row: { flexDirection: "row", gap: space.s300, paddingHorizontal: space.s300 },
  card: { gap: space.s200 },
});
