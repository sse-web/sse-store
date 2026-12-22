import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  type ThemePreference,
  useStore,
} from "../../src/context/StoreContext";
import { DEFAULT_API_BASE_URL, checkServerHealth } from "../../src/lib/api";

export default function SettingsScreen() {
  const { apiBaseUrl, setApiBaseUrl, themePref, setThemePref, palette } = useStore();
  const [draftUrl, setDraftUrl] = useState(apiBaseUrl);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSaveAndTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      await setApiBaseUrl(draftUrl);
      const res = await checkServerHealth(draftUrl);
      setStatusMsg(
        `Connected successfully${res.version ? ` (API v${res.version})` : ""}`
      );
    } catch (err: unknown) {
      Alert.alert(
        "Connection Failed",
        err instanceof Error ? err.message : "Could not reach server."
      );
    } finally {
      setTesting(false);
    }
  };

  const themes: Array<{ id: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { id: "dark", label: "Dark", icon: "moon-outline" },
    { id: "light", label: "Light", icon: "sunny-outline" },
    { id: "system", label: "System", icon: "phone-portrait-outline" },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={["top"]}>
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>Appearance</Text>
          <View style={styles.themeRow}>
            {themes.map((t) => {
              const active = themePref === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => void setThemePref(t.id)}
                  style={[
                    styles.themeBtn,
                    {
                      backgroundColor: active ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={t.icon}
                    size={16}
                    color={active ? palette.primary : palette.textMuted}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: active ? palette.primary : palette.text,
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Server Endpoint */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            SSE Store Server URL
          </Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            Points directly to your deployed SSE Store website API.
          </Text>

          <TextInput
            value={draftUrl}
            onChangeText={setDraftUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={DEFAULT_API_BASE_URL}
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />

          <View style={styles.btnRow}>
            <Pressable
              disabled={testing}
              onPress={() => void handleSaveAndTest()}
              style={[styles.saveBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={styles.saveText}>
                {testing ? "Testing..." : "Save & Test Connection"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setDraftUrl(DEFAULT_API_BASE_URL);
                void setApiBaseUrl(DEFAULT_API_BASE_URL);
                setStatusMsg(null);
              }}
              style={[
                styles.resetBtn,
                { borderColor: palette.border, backgroundColor: palette.surfaceMuted },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: "600", color: palette.text }}>
                Reset
              </Text>
            </Pressable>
          </View>

          {statusMsg && (
            <Text style={{ fontSize: 12, color: palette.primary, fontWeight: "600" }}>
              {statusMsg}
            </Text>
          )}
        </View>

        {/* About */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            SSE Store
          </Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            Version 1.0.0 · Native Bento UI · Expo Android Client
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontWeight: "800" },
  body: { padding: 16, gap: 14 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  themeRow: { flexDirection: "row", gap: 8 },
  themeBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  btnRow: { flexDirection: "row", gap: 8 },
  saveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
  resetBtn: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
