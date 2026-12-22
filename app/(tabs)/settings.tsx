import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  type ThemePreference,
  useStore,
} from "../../src/context/StoreContext";
import { STORE_APP_VERSION } from "../../src/lib/api";

export default function AccountSettingsScreen() {
  const {
    user,
    authLoading,
    signInWithSSE,
    signOut,
    themePref,
    setThemePref,
    palette,
    downloads,
    clearAllCache,
    openUnknownSourcesSettings,
  } = useStore();

  const themes: Array<{
    id: ThemePreference;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }> = [
    { id: "dark", label: "Dark", icon: "moon-outline" },
    { id: "light", label: "Light", icon: "sunny-outline" },
    { id: "system", label: "System", icon: "phone-portrait-outline" },
  ];

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.bg }]}
      edges={["top"]}
    >
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>
          Account &amp; Settings
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* SSE Accounts Login / Profile Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-checkmark" size={18} color={palette.primary} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              SSE Account
            </Text>
          </View>

          {authLoading ? (
            <View style={{ paddingVertical: 14, alignItems: "center" }}>
              <ActivityIndicator color={palette.primary} />
            </View>
          ) : user ? (
            <View style={{ gap: 14 }}>
              <View style={styles.profileRow}>
                {user.image ? (
                  <Image source={{ uri: user.image }} style={styles.avatar} />
                ) : (
                  <View
                    style={[
                      styles.avatarFallback,
                      { backgroundColor: palette.primarySoft },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 20,
                        fontWeight: "800",
                        color: palette.primary,
                      }}
                    >
                      {(user.name || "S").slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={[styles.profileName, { color: palette.text }]}>
                      {user.name}
                    </Text>
                    {user.isAdmin && (
                      <View
                        style={[
                          styles.roleBadge,
                          { backgroundColor: palette.primarySoft },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "800",
                            color: palette.primary,
                          }}
                        >
                          ADMIN
                        </Text>
                      </View>
                    )}
                  </View>
                  {user.username && (
                    <Text style={{ fontSize: 12, color: palette.textMuted }}>
                      @{user.username}
                    </Text>
                  )}
                  <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                    {user.email}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() =>
                  Alert.alert("Sign Out?", "Sign out of your SSE Account on this device?", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Sign Out", style: "destructive", onPress: () => void signOut() },
                  ])
                }
                style={[
                  styles.outlineBtn,
                  { borderColor: palette.danger, backgroundColor: palette.dangerSoft },
                ]}
              >
                <Ionicons name="log-out-outline" size={16} color={palette.danger} />
                <Text style={{ fontSize: 13, fontWeight: "700", color: palette.danger }}>
                  Sign Out
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <Text style={{ fontSize: 13, color: palette.textMuted, lineHeight: 19 }}>
                Sign in with your SSE Account to sync downloads, access pre-release builds, and manage your SSE ecosystem apps.
              </Text>
              <Pressable
                onPress={() => void signInWithSSE()}
                style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
              >
                <Ionicons name="log-in-outline" size={18} color="#ffffff" />
                <Text style={styles.primaryBtnText}>Sign in with SSE Accounts</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Appearance
          </Text>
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
                      backgroundColor: active
                        ? palette.primarySoft
                        : palette.surfaceMuted,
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

        {/* Built-in APK Installer & Storage */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Built-in APK Installer
          </Text>
          <Text style={{ fontSize: 12, color: palette.textMuted, lineHeight: 18 }}>
            Enable "Install unknown apps" for SSE Store so one-tap installs and updates work smoothly without interruptions.
          </Text>
          <Pressable
            onPress={() => void openUnknownSourcesSettings()}
            style={[
              styles.outlineBtn,
              { borderColor: palette.border, backgroundColor: palette.surfaceMuted },
            ]}
          >
            <Ionicons name="construct-outline" size={16} color={palette.text} />
            <Text style={{ fontSize: 13, fontWeight: "700", color: palette.text }}>
              Manage Install Permission
            </Text>
          </Pressable>

          {downloads.length > 0 && (
            <Pressable
              onPress={() =>
                Alert.alert(
                  "Clear APK Cache?",
                  `Remove ${downloads.length} cached APK file(s)?`,
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Clear",
                      style: "destructive",
                      onPress: () => void clearAllCache(),
                    },
                  ]
                )
              }
              style={[
                styles.outlineBtn,
                { borderColor: palette.border, backgroundColor: palette.surfaceMuted },
              ]}
            >
              <Ionicons name="trash-outline" size={16} color={palette.textMuted} />
              <Text style={{ fontSize: 13, fontWeight: "600", color: palette.text }}>
                Clear Cached APKs ({downloads.length})
              </Text>
            </Pressable>
          )}
        </View>

        {/* About SSE Store */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.aboutRow}>
            <Image
              source={require("../../assets/icon.png")}
              style={styles.aboutIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                SSE Store
              </Text>
              <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
                Version {STORE_APP_VERSION} · Official SSE Android App Store
              </Text>
              <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                Package: sse.world.store
              </Text>
            </View>
          </View>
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
  body: { padding: 16, gap: 14, paddingBottom: 36 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: { fontSize: 16, fontWeight: "800" },
  roleBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  primaryBtn: {
    height: 46,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  outlineBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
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
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  aboutIcon: { width: 46, height: 46, borderRadius: 12 },
});
