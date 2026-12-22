import React from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../../src/context/StoreContext";
import { AppIcon } from "../../src/components/AppIcon";
import { formatBytes, formatShortDate, formatSpeed } from "../../src/lib/api";

export default function DownloadsScreen() {
  const {
    palette,
    downloads,
    activeDownload,
    cancelActiveDownload,
    installLocalApk,
    deleteLocalApk,
    clearAllCache,
  } = useStore();

  const handleClearAll = () => {
    Alert.alert(
      "Clear APK Cache?",
      "Delete all downloaded APK installers from local cache? Installed apps will not be affected.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: () => void clearAllCache() },
      ]
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.bg }]}
      edges={["top"]}
    >
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View>
          <Text style={[styles.title, { color: palette.text }]}>Downloads</Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            {downloads.length} cached APK{downloads.length === 1 ? "" : "s"}
          </Text>
        </View>
        {downloads.length > 0 && (
          <Pressable
            onPress={handleClearAll}
            style={[styles.clearBtn, { backgroundColor: palette.dangerSoft }]}
          >
            <Ionicons name="trash-outline" size={14} color={palette.danger} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.danger }}>
              Clear All
            </Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={downloads}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          activeDownload ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.primary,
                  marginBottom: 4,
                },
              ]}
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: palette.text }]}>
                    {activeDownload.appName} · v{activeDownload.version}
                  </Text>
                  <Text style={{ fontSize: 11, color: palette.primary, marginTop: 2 }}>
                    {activeDownload.stage === "installing"
                      ? "Launching Built-in APK Installer..."
                      : `${Math.round(activeDownload.progress * 100)}% · ${formatBytes(activeDownload.bytesWritten)}${activeDownload.totalBytes > 0 ? ` / ${formatBytes(activeDownload.totalBytes)}` : ""} ${formatSpeed(activeDownload.speedBps)}`}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void cancelActiveDownload()}
                  style={[styles.clearBtn, { backgroundColor: palette.dangerSoft }]}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: palette.danger }}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
              <View style={[styles.track, { backgroundColor: palette.surfaceMuted }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: palette.primary,
                      width: `${Math.max(4, Math.round(activeDownload.progress * 100))}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="download-outline" size={44} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              No downloaded APKs yet
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: palette.textMuted,
                textAlign: "center",
              }}
            >
              APKs downloaded from SSE Store appear here for instant offline reinstall.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.row}>
              <AppIcon
                name={item.appName}
                icon={item.icon}
                iconSvg={item.iconSvg}
                accent={item.accent}
                size={46}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
                  {item.appName} · v{item.version}
                </Text>
                <Text
                  style={{ fontSize: 11, color: palette.textMuted }}
                  numberOfLines={1}
                >
                  {item.fileName}
                </Text>
                <Text
                  style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}
                >
                  {item.fileSize} · {formatShortDate(item.downloadedAt)}
                </Text>
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={() => void installLocalApk(item)}
                style={[styles.installBtn, { backgroundColor: palette.primary }]}
              >
                <Ionicons name="construct-outline" size={15} color="#ffffff" />
                <Text style={styles.installText}>Install APK</Text>
              </Pressable>
              <Pressable
                onPress={() => void deleteLocalApk(item.id)}
                style={[styles.deleteBtn, { backgroundColor: palette.dangerSoft }]}
              >
                <Ionicons name="trash-outline" size={16} color={palette.danger} />
              </Pressable>
            </View>
          </View>
        )}
      />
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
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontWeight: "800" },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  list: { padding: 16, gap: 12 },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 90,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "700" },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  installBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  installText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
  deleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  track: { height: 5, borderRadius: 999, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 999 },
});
