import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "../../src/context/StoreContext";
import { fetchApps, pickBestAndroidRelease } from "../../src/lib/api";
import { AppIcon } from "../../src/components/AppIcon";
import type { ApkAppDTO } from "../../src/types/apk";

export default function StoreScreen() {
  const router = useRouter();
  const { apiBaseUrl, palette, themePref, setThemePref } = useStore();
  const [apps, setApps] = useState<ApkAppDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await fetchApps(apiBaseUrl);
        setApps(list);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Could not load store");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiBaseUrl]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const a of apps) {
      if (a.category) set.add(a.category);
    }
    return ["All", ...Array.from(set).sort()];
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (activeCategory !== "All" && a.category !== activeCategory) return false;
      if (q) {
        const hay = `${a.name} ${a.slug} ${a.tagline} ${a.description} ${a.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, activeCategory, search]);

  const toggleTheme = () => {
    void setThemePref(palette.isDark ? "light" : "dark");
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={["top"]}>
      {/* Single-Row Bento Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandBadge, { backgroundColor: palette.primary }]}>
            <Ionicons name="cube" size={18} color="#ffffff" />
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: palette.text }]}>SSE Store</Text>
            <Text style={[styles.brandSub, { color: palette.textMuted }]}>
              Official Store · v3.0.0
            </Text>
          </View>
        </View>

        <Pressable
          onPress={toggleTheme}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons
            name={palette.isDark ? "sunny-outline" : "moon-outline"}
            size={18}
            color={palette.text}
          />
        </Pressable>
      </View>

      {/* Search + Category Pills */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons name="search" size={17} color={palette.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search apps, versions, or packages..."
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={17} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        {categories.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRail}
          >
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setActiveCategory(cat)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? palette.primary : palette.surface,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: active ? "#ffffff" : palette.textMuted },
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Content */}
      {loading && apps.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
          <Text style={[styles.centerSub, { color: palette.textMuted }]}>
            Loading SSE Store...
          </Text>
        </View>
      ) : error && apps.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={44} color={palette.danger} />
          <Text style={[styles.errorTitle, { color: palette.text }]}>
            Could not reach store
          </Text>
          <Text style={[styles.centerSub, { color: palette.textMuted }]}>
            {error}
          </Text>
          <Pressable
            onPress={() => void load(false)}
            style={[styles.retryBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id || item.slug}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="apps-outline" size={40} color={palette.textMuted} />
              <Text style={[styles.centerSub, { color: palette.textMuted }]}>
                No apps match your search.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const best = pickBestAndroidRelease(item.releases);
            const ver = best?.version || item.latestVersion;
            return (
              <Pressable
                onPress={() => router.push(`/app/${item.slug}`)}
                style={[
                  styles.card,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <AppIcon
                    name={item.name}
                    iconUrl={item.iconUrl}
                    accentColor={item.accentColor}
                    size={54}
                  />
                  <View style={styles.cardInfo}>
                    <Text
                      numberOfLines={1}
                      style={[styles.cardTitle, { color: palette.text }]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.cardTagline, { color: palette.textMuted }]}
                    >
                      {item.tagline || item.category || "SSE Ecosystem App"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.getPill,
                      { backgroundColor: palette.primarySoft },
                    ]}
                  >
                    <Text style={[styles.getPillText, { color: palette.primary }]}>
                      Get
                    </Text>
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: palette.border }]}>
                  <Text style={[styles.metaMono, { color: palette.text }]}>
                    {ver ? `v${ver}` : "No builds"}
                  </Text>
                  <Text style={[styles.metaMuted, { color: palette.textMuted }]}>
                    · {item.totalDownloads || 0} downloads · {item.releases.length} builds
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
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
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  brandSub: { fontSize: 11, marginTop: 1 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  pillRail: { gap: 8, paddingBottom: 4 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: "600" },
  listContent: { padding: 16, gap: 12, paddingBottom: 32 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  cardTagline: { fontSize: 12, marginTop: 2 },
  getPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  getPillText: { fontSize: 12, fontWeight: "700" },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 4,
  },
  metaMono: { fontSize: 12, fontWeight: "700" },
  metaMuted: { fontSize: 12 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 10,
  },
  errorTitle: { fontSize: 16, fontWeight: "700" },
  centerSub: { fontSize: 13, textAlign: "center" },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
});
