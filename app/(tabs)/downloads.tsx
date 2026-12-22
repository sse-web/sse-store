import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../../src/context/StoreContext";
import { AppIcon } from "../../src/components/AppIcon";
import { formatShortDate } from "../../src/lib/api";

export default function DownloadsScreen() {
  const { palette, downloads, installLocalApk, deleteLocalApk } = useStore();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={["top"]}>
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>Downloads</Text>
        <Text style={{ fontSize: 12, color: palette.textMuted }}>
          {downloads.length} cached APK{downloads.length === 1 ? "" : "s"}
        </Text>
      </View>

      <FlatList
        data={downloads}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="download-outline" size={44} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              No downloads yet
            </Text>
            <Text style={{ fontSize: 13, color: palette.textMuted, textAlign: "center" }}>
              APKs you download from the Store will appear here for quick re-install.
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
                iconUrl={item.iconUrl}
                accentColor={item.accentColor}
                size={46}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
                  {item.appName} · v{item.version}
                </Text>
                <Text style={{ fontSize: 11, color: palette.textMuted }} numberOfLines={1}>
                  {item.fileName}
                </Text>
                <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                  {item.fileSizeLabel} · {formatShortDate(item.downloadedAt)}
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
                style={[
                  styles.deleteBtn,
                  { backgroundColor: palette.dangerSoft },
                ]}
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
});
