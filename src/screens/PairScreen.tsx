import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api } from "../api";
import { formatCode, isCompleteCode } from "../code";
import { pairMessage } from "../messages";
import type { Session } from "../session";
import { colors, mono, space } from "../theme";

type Props = { api: Api; notice?: string; onPaired: (session: Session) => void | Promise<void> };

const DEFAULT_PHONE_NAME = Platform.OS === "ios" ? "iPhone" : "Android phone";
const SAVE_FAILED = "The phone linked, but could not save its sign-in. Make a new code and try again.";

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
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>Whatzify</Text>
        <Text style={styles.title}>Link this phone to your store</Text>

        {notice ? <Text style={[styles.banner, styles.warn]} accessibilityLiveRegion="polite">{notice}</Text> : null}

        <View style={styles.steps}>
          <Text style={styles.step}>1. In Shopify admin, open Whatzify, then Mobile app.</Text>
          <Text style={styles.step}>2. Choose Show a pairing code.</Text>
          <Text style={styles.step}>3. Type the code here. It works once, for 5 minutes.</Text>
        </View>

        <Text style={styles.label}>Pairing code</Text>
        <TextInput
          style={[styles.input, styles.codeInput]}
          value={code}
          onChangeText={(text) => setCode(formatCode(text))}
          placeholder="ABCD-EFGH"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="Pairing code"
        />

        <Text style={styles.label}>Name for this phone</Text>
        <TextInput style={styles.input} value={phoneName} onChangeText={setPhoneName} maxLength={40} autoCorrect={false} accessibilityLabel="Name for this phone" />

        {error ? <Text style={[styles.banner, styles.bad]} accessibilityRole="alert">{error}</Text> : null}

        <Pressable
          onPress={submit}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityLabel="Link this phone"
          accessibilityState={{ disabled: !ready, busy }}
          style={({ pressed }) => [styles.button, !ready && styles.buttonOff, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color={colors.accentInk} /> : <Text style={styles.buttonText}>Link this phone</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.l, gap: space.s, flexGrow: 1, justifyContent: "center" },
  brand: { color: colors.accent, fontSize: 14, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  title: { color: colors.ink, fontSize: 28, fontWeight: "700", marginBottom: space.s },
  steps: { gap: 4, marginBottom: space.m },
  step: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  label: { color: colors.ink, fontSize: 13, fontWeight: "600", marginTop: space.s },
  input: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: space.m, paddingVertical: 14, fontSize: 16, color: colors.ink },
  codeInput: { fontFamily: mono, fontSize: 28, letterSpacing: 4, textAlign: "center" },
  banner: { borderRadius: 12, padding: space.m, fontSize: 14, lineHeight: 20, marginTop: space.s },
  bad: { backgroundColor: colors.dangerSoft, color: colors.danger },
  warn: { backgroundColor: colors.warnSoft, color: colors.ink },
  button: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: space.m },
  buttonOff: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  buttonText: { color: colors.accentInk, fontSize: 16, fontWeight: "700" },
});
