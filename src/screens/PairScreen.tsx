import { useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { KeyboardLift } from "../KeyboardLift";
import type { Api } from "../api";
import { formatCode, isCompleteCode } from "../code";
import { desktop, deviceWords } from "../desktop";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { mono } from "../theme";
import { Banner, Button, Icon, Text, TextField, color, radius, space, TOUCH } from "../ui";

type Props = { api: Api; notice?: string; onPaired: (session: Session) => void | Promise<void> };

const DEFAULT_PHONE_NAME = desktop ? (desktop.platform === "darwin" ? "Mac" : "Windows computer") : Platform.OS === "ios" ? "iPhone" : "Android phone";
const SAVE_FAILED = deviceWords("The phone linked, but could not save its sign-in. Make a new code and try again.");
const STEPS = ["In Shopify admin, open Whatzify, then Mobile app.", "Choose Show a pairing code.", "Type the code here. It works once, for 5 minutes."];

export function PairScreen({ api, notice, onPaired }: Props) {
  const [code, setCode] = useState("");
  const [phoneName, setPhoneName] = useState(DEFAULT_PHONE_NAME);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false); // set at once, unlike state: a quick second tap or Return press cannot send the same code twice
  const ready = isCompleteCode(code) && !busy;

  const submit = async () => {
    if (!isCompleteCode(code) || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await api.pair(code, phoneName.trim() || DEFAULT_PHONE_NAME);
      if (!result.ok) {
        setError(pairMessage(result));
        return;
      }
      await onPaired({ token: result.token, shop: result.shop, deviceId: result.deviceId, deviceName: result.deviceName });
    } catch {
      setError(SAVE_FAILED); // linking worked on the server but this phone could not keep the sign-in
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <KeyboardLift style={styles.fill}>
      <ScrollView contentContainerStyle={[styles.content, desktop && styles.narrow]} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={styles.mark}><Icon name="chat" size={22} tint={color.textBrandOnBgFill} /></View>
          <Text variant="headingLg" weight="bold">Whatzify</Text>
        </View>
        <Text variant="headingLg" style={styles.title}>{deviceWords("Link this phone to your store")}</Text>

        {notice ? <Banner tone="warning">{notice}</Banner> : null}

        <View style={styles.steps}>
          {STEPS.map((step, index) => (
            <View key={step} style={styles.step}>
              <View style={styles.number}><Text variant="bodySm" weight="semibold">{index + 1}</Text></View>
              <Text variant="bodyMd" tone="subdued" style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <View style={styles.field}>
          <Text variant="bodyMd" weight="medium">Pairing code</Text>
          <TextInput
            style={styles.code}
            value={code}
            onChangeText={(text) => setCode(formatCode(text))}
            placeholder="ABCD-EFGH"
            placeholderTextColor={color.textSecondary}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={submit}
            accessibilityLabel="Pairing code"
          />
        </View>

        <TextField label={deviceWords("Name for this phone")} value={phoneName} onChangeText={setPhoneName} maxLength={40} autoCorrect={false} />

        {error ? <Banner tone="critical">{error}</Banner> : null}

        <Button variant="primary" fullWidth loading={busy} disabled={!ready} onPress={submit} accessibilityLabel={deviceWords("Link this phone")}>{deviceWords("Link this phone")}</Button>
      </ScrollView>
    </KeyboardLift>
  );
}

const styles = StyleSheet.create({
  narrow: { width: "100%", maxWidth: 480, alignSelf: "center" }, // on a computer the form does not stretch across the window
  fill: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.s500, gap: space.s400, flexGrow: 1, justifyContent: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: space.s200 },
  mark: { width: 36, height: 36, borderRadius: radius.r200, backgroundColor: color.bgFillBrand, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 26, lineHeight: 32 },
  steps: { gap: space.s200 },
  step: { flexDirection: "row", alignItems: "flex-start", gap: space.s300 },
  number: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.bgFillSecondary, alignItems: "center", justifyContent: "center" },
  stepText: { flex: 1 },
  field: { gap: space.s100 },
  code: {
    minHeight: TOUCH + 16, borderRadius: radius.r300, borderWidth: 1, borderColor: color.inputBorder, backgroundColor: color.inputBgSurface, color: color.text,
    fontFamily: mono, fontSize: 28, letterSpacing: 4, textAlign: "center", paddingHorizontal: space.s300,
  },
});
