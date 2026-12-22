import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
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
import {
  formatBytes,
  formatSpeed,
  isNewerVersion,
  pickBestAndroidRelease,
} from "../../src/lib/api";
import { AppIcon } from "../../src/components/AppIcon";
import { CircularDownloadRing } from "../../src/components/CircularDownloadRing";
import type { ApkAppDTO } from "../../src/types/apk";

export default function StoreScreen() {
  const router = useRouter();
  const {
    apps,
    catalogLoading,
    catalogError,
    refreshCatalog,
    user,
    palette,
    setThemePref,
    activeDownload,
    downloadAndInstall,
    cancelActiveDownload,
    installedApps,
    pendingUpdates,
  } = useStore();

  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshCatalog();
    setRefreshing(false);
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const a of apps) {
      if (a.category) set.add(a.category);
    }
    return ["All", ...Array.from(set).sort()];
  }, [apps]);

  const featuredApp = useMemo(() => {
    return apps.find((a) => a.featured) || apps.find((a) => a.recommended) || apps[0] || null;
  }, [apps]);

  const recommendedApps = useMemo(() => {
    const recs = apps.filter((a) => a.recommended || a.featured);
    return recs.length > 0 ? recs.slice(0, 8) : apps.slice(0, 6);
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (activeCategory !== "All" && a.category !== activeCategory) return false;
      if (q) {
        const hay = `${a.name} ${a.slug} ${a.tagline} ${a.description} ${a.category} ${(a.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, activeCategory, search]);

  const isSearching = search.trim().length > 0 || activeCategory !== "All";

  const renderAppRow = ({ item }: { item: ApkAppDTO }) => {
    const best = pickBestAndroidRelease(item.releases);
    const inst = installedApps[item.slug];
    const hasUpdate = Boolean(
      inst && best && isNewerVersion(best.version, inst.installedVersion)
    );
    const isDownloadingThis = activeDownload?.appSlug === item.slug;

    const ctaLabel = isDownloadingThis
      ? `${Math.round((activeDownload?.progress || 0) * 100)}%`
      : hasUpdate
        ? "Update"
        : inst
          ? "Installed"
          : "Install";

    return (
      <Pressable
        onPress={() => router.push(`/app/${item.slug}`)}
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.cardTop}>
          <CircularDownloadRing
            size={56}
            progress={isDownloadingThis ? activeDownload?.progress || 0 : 0}
            active={isDownloadingThis}
            color={palette.primary}
            trackColor={palette.border}
          >
            <AppIcon
              name={item.name}
              icon={item.icon}
              iconSvg={item.iconSvg}
              accent={item.accent}
              size={56}
            />
          </CircularDownloadRing>

          <View style={styles.cardInfo}>
            <View style={styles.titleRow}>
              <Text
                numberOfLines={1}
                style={[styles.cardTitle, { color: palette.text }]}
              >
                {item.name}
              </Text>
              {item.recommended && (
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color={palette.primary}
                />
              )}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.cardTagline, { color: palette.textMuted }]}
            >
              {item.tagline || item.category || "SSE Ecosystem App"}
            </Text>
            <View style={styles.metaRow}>
              <Text style={[styles.metaMono, { color: palette.textMuted }]}>
                {best ? `v${best.version}` : "No APK"}
              </Text>
              {best?.fileSize && best.fileSize !== "—" && (
                <Text style={[styles.metaMuted, { color: palette.textMuted }]}>
                  · {best.fileSize}
                </Text>
              )}
              <Text style={[styles.metaMuted, { color: palette.textMuted }]}>
                · {item.totalDownloads || 0} DLs
              </Text>
            </View>
          </View>

          <Pressable
            disabled={!best || (Boolean(activeDownload) && !isDownloadingThis)}
            onPress={(e) => {
              e.stopPropagation();
              if (isDownloadingThis) {
                void cancelActiveDownload();
              } else if (best) {
                void downloadAndInstall(item, best);
              }
            }}
            style={[
              styles.actionPill,
              {
                backgroundColor: isDownloadingThis
                  ? palette.dangerSoft
                  : hasUpdate
                    ? palette.primary
                    : inst
                      ? palette.surfaceMuted
                      : palette.primarySoft,
              },
            ]}
          >
            <Text
              style={[
                styles.actionPillText,
                {
                  color: isDownloadingThis
                    ? palette.danger
                    : hasUpdate
                      ? "#ffffff"
                      : inst
                        ? palette.text
                        : palette.primary,
                },
              ]}
            >
              {isDownloadingThis ? "Cancel" : ctaLabel}
            </Text>
          </Pressable>
        </View>

        {isDownloadingThis && activeDownload && (
          <View style={styles.inlineProgressWrap}>
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: palette.surfaceMuted },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: palette.primary,
                    width: `${Math.max(5, Math.round(activeDownload.progress * 100))}%`,
                  },
                ]}
              />
            </View>
            <View style={styles.progressMetaRow}>
              <Text style={[styles.progressMeta, { color: palette.primary }]}>
                {activeDownload.stage === "installing"
                  ? "Opening APK Installer..."
                  : activeDownload.stage === "connecting"
                    ? "Connecting..."
                    : `${Math.round(activeDownload.progress * 100)}% · ${formatBytes(activeDownload.bytesWritten)}${activeDownload.totalBytes > 0 ? ` / ${formatBytes(activeDownload.totalBytes)}` : ""}`}
              </Text>
              {activeDownload.speedBps > 0 && activeDownload.stage === "downloading" && (
                <Text style={[styles.progressMeta, { color: palette.textMuted }]}>
                  {formatSpeed(activeDownload.speedBps)}
                </Text>
              )}
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  const renderListHeader = () => (
    <View style={{ gap: 16, marginBottom: 4 }}>
      {/* Live Global Download Bar */}
      {activeDownload && (
        <View
          style={[
            styles.activeBanner,
            { backgroundColor: palette.surface, borderColor: palette.primary },
          ]}
        >
          <View style={styles.activeBannerTop}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.activeBannerTitle, { color: palette.text }]}>
                {activeDownload.stage === "installing"
                  ? `Installing ${activeDownload.appName}...`
                  : `Downloading ${activeDownload.appName} v${activeDownload.version}`}
              </Text>
              <Text style={{ fontSize: 11, color: palette.textMuted, marginTop: 2 }}>
                {Math.round(activeDownload.progress * 100)}%
                {activeDownload.totalBytes > 0
                  ? ` · ${formatBytes(activeDownload.bytesWritten)} / ${formatBytes(activeDownload.totalBytes)}`
                  : ""}
                {activeDownload.speedBps > 0
                  ? ` · ${formatSpeed(activeDownload.speedBps)}`
                  : ""}
              </Text>
            </View>
            <Pressable
              onPress={() => void cancelActiveDownload()}
              style={[styles.cancelChip, { backgroundColor: palette.dangerSoft }]}
            >
              <Ionicons name="close" size={14} color={palette.danger} />
              <Text style={{ fontSize: 11, fontWeight: "700", color: palette.danger }}>
                Cancel
              </Text>
            </Pressable>
          </View>
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: palette.surfaceMuted, marginTop: 8 },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: palette.primary,
                  width: `${Math.max(4, Math.round(activeDownload.progress * 100))}%`,
                },
              ]}
            />
          </View>
        </View>
      )}

      {/* Pending Updates Shortcut Banner */}
      {pendingUpdates.length > 0 && !isSearching && (
        <Pressable
          onPress={() => router.push("/(tabs)/updates")}
          style={[
            styles.updateBanner,
            { backgroundColor: palette.primarySoft, borderColor: palette.primary },
          ]}
        >
          <View style={styles.updateBannerLeft}>
            <Ionicons name="sync-circle" size={22} color={palette.primary} />
            <View>
              <Text style={[styles.updateBannerTitle, { color: palette.text }]}>
                {pendingUpdates.length} SSE App Update
                {pendingUpdates.length === 1 ? "" : "s"} Available
              </Text>
              <Text style={{ fontSize: 11, color: palette.textMuted }}>
                Tap to update your installed SSE apps
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.primary} />
        </Pressable>
      )}

      {/* Featured Spotlight Hero */}
      {!isSearching && featuredApp && (
        <Pressable
          onPress={() => router.push(`/app/${featuredApp.slug}`)}
          style={[
            styles.heroCard,
            {
              backgroundColor: palette.surface,
              borderColor: `${featuredApp.accent || palette.primary}55`,
            },
          ]}
        >
          <View style={styles.heroBadgeRow}>
            <View
              style={[
                styles.featuredBadge,
                { backgroundColor: `${featuredApp.accent || palette.primary}22` },
              ]}
            >
              <Ionicons
                name="sparkles"
                size={12}
                color={featuredApp.accent || palette.primary}
              />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "800",
                  color: featuredApp.accent || palette.primary,
                  textTransform: "uppercase",
                  letterSpacing: 0.6,
                }}
              >
                Editor's Choice
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: palette.textMuted }}>
              {featuredApp.category}
            </Text>
          </View>

          <View style={styles.heroBody}>
            <AppIcon
              name={featuredApp.name}
              icon={featuredApp.icon}
              iconSvg={featuredApp.iconSvg}
              accent={featuredApp.accent}
              size={64}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: palette.text }]}>
                {featuredApp.name}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.heroSub, { color: palette.textMuted }]}
              >
                {featuredApp.tagline || featuredApp.description}
              </Text>
            </View>
          </View>

          <View style={styles.heroFooter}>
            <Text style={{ fontSize: 11, color: palette.textMuted, fontWeight: "600" }}>
              {featuredApp.developerName || "SSE World Labs"} ·{" "}
              {featuredApp.minAndroidVersion || "Android 8.0+"}
            </Text>
            <View style={[styles.heroCta, { backgroundColor: palette.primary }]}>
              <Text style={styles.heroCtaText}>View App</Text>
            </View>
          </View>
        </Pressable>
      )}

      {/* Recommended for You Horizontal Rail */}
      {!isSearching && recommendedApps.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Recommended for You
            </Text>
            <Text style={{ fontSize: 11, color: palette.textMuted }}>
              Official SSE Picks
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingRight: 8 }}
          >
            {recommendedApps.map((rec) => {
              const best = pickBestAndroidRelease(rec.releases);
              return (
                <Pressable
                  key={`rec-${rec.slug}`}
                  onPress={() => router.push(`/app/${rec.slug}`)}
                  style={[
                    styles.recCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <AppIcon
                    name={rec.name}
                    icon={rec.icon}
                    iconSvg={rec.iconSvg}
                    accent={rec.accent}
                    size={54}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.recName, { color: palette.text }]}
                  >
                    {rec.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 11, color: palette.textMuted }}
                  >
                    {best ? `v${best.version}` : rec.category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Section Title for Full List */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {isSearching ? `Results (${filtered.length})` : "All SSE Apps"}
        </Text>
        <Text style={{ fontSize: 11, color: palette.textMuted }}>
          {filtered.length} available
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.bg }]}
      edges={["top"]}
    >
      {/* Top Play Store-Style Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View style={styles.brandRow}>
          <Image
            source={require("../../assets/icon.png")}
            style={styles.brandBadge}
            resizeMode="cover"
          />
          <View>
            <Text style={[styles.brandTitle, { color: palette.text }]}>
              SSE Store
            </Text>
            <Text style={[styles.brandSub, { color: palette.textMuted }]}>
              Official App Store
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => void setThemePref(palette.isDark ? "light" : "dark")}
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

          <Pressable
            onPress={() => router.push("/(tabs)/settings")}
            style={[
              styles.avatarBtn,
              { backgroundColor: palette.primarySoft, borderColor: palette.primary },
            ]}
          >
            {user?.image ? (
              <Image source={{ uri: user.image }} style={styles.avatarImg} />
            ) : (
              <Ionicons
                name={user ? "person" : "log-in-outline"}
                size={18}
                color={palette.primary}
              />
            )}
          </Pressable>
        </View>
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
            placeholder="Search SSE apps, tags, or packages..."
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
      {catalogLoading && apps.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
          <Text style={[styles.centerSub, { color: palette.textMuted }]}>
            Loading SSE Store...
          </Text>
        </View>
      ) : catalogError && apps.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={44} color={palette.danger} />
          <Text style={[styles.errorTitle, { color: palette.text }]}>
            Could not reach SSE Store
          </Text>
          <Text style={[styles.centerSub, { color: palette.textMuted }]}>
            {catalogError}
          </Text>
          <Pressable
            onPress={() => void refreshCatalog()}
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
          ListHeaderComponent={renderListHeader}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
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
          renderItem={renderAppRow}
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
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandBadge: { width: 36, height: 36, borderRadius: 11 },
  brandTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  brandSub: { fontSize: 11, marginTop: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: { width: 38, height: 38, borderRadius: 19 },
  searchWrap: { paddingHorizontal: 16, paddingTop: 10, gap: 9 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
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
  listContent: { padding: 16, gap: 11, paddingBottom: 36 },
  activeBanner: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 13,
  },
  activeBannerTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  activeBannerTitle: { fontSize: 13, fontWeight: "700" },
  cancelChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  updateBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  updateBannerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  updateBannerTitle: { fontSize: 13, fontWeight: "800" },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featuredBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBody: { flexDirection: "row", alignItems: "center", gap: 14 },
  heroTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  heroSub: { fontSize: 12, marginTop: 3, lineHeight: 17 },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  heroCta: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  heroCtaText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  recCard: {
    width: 118,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 7,
  },
  recName: { fontSize: 12, fontWeight: "700", textAlign: "center" },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardInfo: { flex: 1, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  cardTitle: { fontSize: 15, fontWeight: "700", flexShrink: 1 },
  cardTagline: { fontSize: 12 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  metaMono: { fontSize: 11, fontWeight: "700" },
  metaMuted: { fontSize: 11 },
  actionPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionPillText: { fontSize: 12, fontWeight: "700" },
  inlineProgressWrap: { gap: 5 },
  progressTrack: {
    height: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  progressMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressMeta: { fontSize: 11, fontWeight: "600" },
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
