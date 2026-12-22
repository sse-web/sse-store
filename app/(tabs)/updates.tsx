import React, { useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../../src/context/StoreContext";
import {
  formatBytes,
  formatShortDate,
  formatSpeed,
  pickBestAndroidRelease,
} from "../../src/lib/api";
import { AppIcon } from "../../src/components/AppIcon";
import { CircularDownloadRing } from "../../src/components/CircularDownloadRing";

export default function UpdatesScreen() {
  const router = useRouter();
  const {
    apps,
    palette,
    refreshCatalog,
    installedApps,
    pendingUpdates,
    activeDownload,
    downloadAndInstall,
    cancelActiveDownload,
    removeTrackedApp,
    openInstalledApp,
  } = useStore();

  const [refreshing, setRefreshing] = useState(false);

  const onCheckUpdates = async () => {
    setRefreshing(true);
    await refreshCatalog();
    setRefreshing(false);
  };

  const managedList = Object.values(installedApps).sort((a, b) =>
    b.installedAt.localeCompare(a.installedAt)
  );
  const pendingSlugs = new Set(pendingUpdates.map((u) => u.app.slug));
  const upToDateList = managedList.filter((m) => !pendingSlugs.has(m.slug));

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.bg }]}
      edges={["top"]}
    >
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View>
          <Text style={[styles.title, { color: palette.text }]}>
            App Updates
          </Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            Manage &amp; update your SSE apps
          </Text>
        </View>
        <Pressable
          onPress={() => void onCheckUpdates()}
          style={[
            styles.checkBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons name="refresh" size={16} color={palette.primary} />
          <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
            Check
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onCheckUpdates()}
            tintColor={palette.primary}
          />
        }
      >
        {/* Status Summary Card */}
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor:
                pendingUpdates.length > 0 ? palette.primarySoft : palette.surface,
              borderColor:
                pendingUpdates.length > 0 ? palette.primary : palette.border,
            },
          ]}
        >
          <Ionicons
            name={
              pendingUpdates.length > 0
                ? "arrow-up-circle"
                : "checkmark-circle"
            }
            size={32}
            color={palette.primary}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.summaryTitle, { color: palette.text }]}>
              {pendingUpdates.length > 0
                ? `${pendingUpdates.length} update${pendingUpdates.length === 1 ? "" : "s"} ready`
                : "All SSE apps are up to date"}
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
              {managedList.length} managed SSE app
              {managedList.length === 1 ? "" : "s"} tracked on this device
            </Text>
          </View>
        </View>

        {/* Pending Updates Section */}
        {pendingUpdates.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
              UPDATES AVAILABLE ({pendingUpdates.length})
            </Text>

            {pendingUpdates.map(({ app, installed, latestRelease }) => {
              const isBusy = activeDownload?.appSlug === app.slug;
              return (
                <View
                  key={app.slug}
                  style={[
                    styles.card,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.row}>
                    <CircularDownloadRing
                      size={50}
                      progress={isBusy ? activeDownload?.progress || 0 : 0}
                      active={isBusy}
                      color={palette.primary}
                      trackColor={palette.border}
                    >
                      <AppIcon
                        name={app.name}
                        icon={app.icon}
                        iconSvg={app.iconSvg}
                        accent={app.accent}
                        size={50}
                      />
                    </CircularDownloadRing>

                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => router.push(`/app/${app.slug}`)}
                    >
                      <Text style={[styles.appName, { color: palette.text }]}>
                        {app.name}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color: palette.primary,
                          fontWeight: "700",
                          marginTop: 2,
                        }}
                      >
                        v{installed.installedVersion} → v{latestRelease.version}
                      </Text>
                      <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                        {latestRelease.fileSize} · {formatShortDate(latestRelease.createdAt)}
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={Boolean(activeDownload) && !isBusy}
                      onPress={() =>
                        isBusy
                          ? void cancelActiveDownload()
                          : void downloadAndInstall(app, latestRelease)
                      }
                      style={[
                        styles.updateBtn,
                        {
                          backgroundColor: isBusy
                            ? palette.dangerSoft
                            : palette.primary,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: isBusy ? palette.danger : "#ffffff",
                        }}
                      >
                        {isBusy ? "Cancel" : "Update"}
                      </Text>
                    </Pressable>
                  </View>

                  {Boolean(app.whatsNew || latestRelease.changelog) && (
                    <Text
                      numberOfLines={3}
                      style={[styles.whatsNew, { color: palette.textMuted }]}
                    >
                      {app.whatsNew || latestRelease.changelog}
                    </Text>
                  )}

                  {isBusy && activeDownload && (
                    <View style={{ gap: 5 }}>
                      <View
                        style={[
                          styles.track,
                          { backgroundColor: palette.surfaceMuted },
                        ]}
                      >
                        <View
                          style={[
                            styles.fill,
                            {
                              backgroundColor: palette.primary,
                              width: `${Math.max(5, Math.round(activeDownload.progress * 100))}%`,
                            },
                          ]}
                        />
                      </View>
                      <Text style={{ fontSize: 11, color: palette.primary, fontWeight: "600" }}>
                        {activeDownload.stage === "installing"
                          ? "Opening APK Installer..."
                          : `${Math.round(activeDownload.progress * 100)}% · ${formatBytes(activeDownload.bytesWritten)}${activeDownload.totalBytes > 0 ? ` / ${formatBytes(activeDownload.totalBytes)}` : ""} ${formatSpeed(activeDownload.speedBps)}`}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Managed / Up-to-Date Apps */}
        <View style={{ gap: 10 }}>
          <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
            MANAGED SSE APPS ({upToDateList.length})
          </Text>

          {managedList.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Ionicons name="cube-outline" size={38} color={palette.textMuted} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                No SSE apps managed yet
              </Text>
              <Text style={{ fontSize: 12, color: palette.textMuted, textAlign: "center" }}>
                Install any app from SSE Store and it will automatically appear here so you get instant update alerts.
              </Text>
              <Pressable
                onPress={() => router.push("/(tabs)")}
                style={[styles.browseBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 13 }}>
                  Browse SSE Store
                </Text>
              </Pressable>
            </View>
          ) : (
            upToDateList.map((inst) => {
              const storeApp = apps.find((a) => a.slug === inst.slug);
              const best = storeApp ? pickBestAndroidRelease(storeApp.releases) : null;
              return (
                <View
                  key={inst.slug}
                  style={[
                    styles.card,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.row}>
                    <AppIcon
                      name={inst.appName}
                      icon={storeApp?.icon || inst.icon}
                      iconSvg={storeApp?.iconSvg || inst.iconSvg}
                      accent={storeApp?.accent || inst.accent}
                      size={46}
                    />
                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => router.push(`/app/${inst.slug}`)}
                    >
                      <Text style={[styles.appName, { color: palette.text }]}>
                        {inst.appName}
                      </Text>
                      <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                        v{inst.installedVersion} · Installed {formatShortDate(inst.installedAt)}
                      </Text>
                    </Pressable>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <Pressable
                        onPress={() => void openInstalledApp(inst.packageName)}
                        style={[
                          styles.smallBtn,
                          { backgroundColor: palette.primarySoft },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "700",
                            color: palette.primary,
                          }}
                        >
                          Open
                        </Text>
                      </Pressable>
                      {storeApp && best && (
                        <Pressable
                          onPress={() => void downloadAndInstall(storeApp, best)}
                          style={[
                            styles.smallBtn,
                            { backgroundColor: palette.surfaceMuted },
                          ]}
                        >
                          <Ionicons name="refresh" size={14} color={palette.text} />
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() =>
                          Alert.alert(
                            "Remove from Updates?",
                            `Stop tracking ${inst.appName} in SSE Store Updates?`,
                            [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Remove",
                                style: "destructive",
                                onPress: () => void removeTrackedApp(inst.slug),
                              },
                            ]
                          )
                        }
                        style={[
                          styles.smallBtn,
                          { backgroundColor: palette.dangerSoft },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={14} color={palette.danger} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontWeight: "800" },
  checkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  body: { padding: 16, gap: 16, paddingBottom: 36 },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
  },
  summaryTitle: { fontSize: 15, fontWeight: "800" },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.7 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  appName: { fontSize: 15, fontWeight: "700" },
  whatsNew: { fontSize: 12, lineHeight: 17 },
  updateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  smallBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  track: { height: 5, borderRadius: 999, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 999 },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  browseBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
});
