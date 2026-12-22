import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { useStore } from "../../src/context/StoreContext";
import {
  buildDownloadUrl,
  fetchAppBySlug,
  formatShortDate,
  groupReleasesByVersion,
  pickBestAndroidRelease,
} from "../../src/lib/api";
import { AppIcon } from "../../src/components/AppIcon";
import type { ApkAppDTO, ReleaseBuildDTO } from "../../src/types/apk";

type ChannelTab = "all" | "stable" | "prerelease" | "deprecated";

export default function AppDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const navigation = useNavigation();
  const {
    apiBaseUrl,
    palette,
    activeDownloadId,
    downloadProgress,
    downloadAndInstall,
  } = useStore();

  const [app, setApp] = useState<ApkAppDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<ChannelTab>("all");
  const [expandedVersions, setExpandedVersions] = useState<Record<string, boolean>>({});
  const [qrRelease, setQrRelease] = useState<ReleaseBuildDTO | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!slug) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const fetched = await fetchAppBySlug(apiBaseUrl, String(slug));
        setApp(fetched);
        navigation.setOptions({ title: fetched.name });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Could not load app");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiBaseUrl, navigation, slug]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const primaryBuild = useMemo(
    () => (app ? pickBestAndroidRelease(app.releases) : null),
    [app]
  );

  const allGroups = useMemo(
    () => (app ? groupReleasesByVersion(app.releases) : []),
    [app]
  );

  const filteredGroups = useMemo(() => {
    return allGroups.filter((g) => {
      if (channel === "stable") return !g.isPrerelease && !g.isDeprecated;
      if (channel === "prerelease") return g.isPrerelease && !g.isDeprecated;
      if (channel === "deprecated") return g.isDeprecated;
      return true;
    });
  }, [allGroups, channel]);

  const latestGroup = useMemo(
    () =>
      filteredGroups.find((g) => g.isLatest && !g.isPrerelease && !g.isDeprecated) ||
      null,
    [filteredGroups]
  );

  const olderGroups = useMemo(
    () => filteredGroups.filter((g) => g.version !== latestGroup?.version),
    [filteredGroups, latestGroup]
  );

  const toggleAccordion = (ver: string) => {
    setExpandedVersions((prev) => ({ ...prev, [ver]: !prev[ver] }));
  };

  const handleShare = async () => {
    if (!app) return;
    await Share.share({
      title: `${app.name} — SSE Store`,
      message: `Download ${app.name} on SSE Store: ${apiBaseUrl}/app/${app.slug}`,
    });
  };

  if (loading && !app) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  if (error || !app) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <Ionicons name="alert-circle-outline" size={44} color={palette.danger} />
        <Text style={[styles.errorText, { color: palette.text }]}>
          {error || "App not found"}
        </Text>
      </View>
    );
  }

  const isPrimaryDownloading =
    primaryBuild && activeDownloadId === primaryBuild.id;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={palette.primary}
        />
      }
    >
      {/* Bento App Identity Header */}
      <View style={styles.heroRow}>
        <AppIcon
          name={app.name}
          iconUrl={app.iconUrl}
          accentColor={app.accentColor}
          size={72}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.appName, { color: palette.text }]}>{app.name}</Text>
          <Text style={[styles.appSub, { color: palette.textMuted }]}>
            {app.category || "SSE Labs"}
            {app.githubSync?.enabled ? " · GitHub Verified" : ""}
          </Text>
          {Boolean(app.tagline) && (
            <Text
              numberOfLines={2}
              style={[styles.tagline, { color: palette.textMuted }]}
            >
              {app.tagline}
            </Text>
          )}
        </View>
      </View>

      {/* Single-Row Emerald Download CTA + Inline QR & Share */}
      <View style={styles.ctaRow}>
        <Pressable
          disabled={!primaryBuild || Boolean(activeDownloadId)}
          onPress={() => primaryBuild && void downloadAndInstall(app, primaryBuild)}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: primaryBuild ? palette.primary : palette.surfaceMuted,
              opacity: activeDownloadId && !isPrimaryDownloading ? 0.6 : 1,
            },
          ]}
        >
          {isPrimaryDownloading ? (
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color="#ffffff" />
              <Text style={styles.primaryBtnText}>
                Downloading {Math.round(downloadProgress * 100)}%
              </Text>
            </View>
          ) : primaryBuild ? (
            <>
              <Ionicons name="download-outline" size={18} color="#ffffff" />
              <Text style={styles.primaryBtnText} numberOfLines={1}>
                Download v{primaryBuild.version} (.{primaryBuild.fileFormat})
              </Text>
            </>
          ) : (
            <Text style={[styles.primaryBtnText, { color: palette.textMuted }]}>
              No Active Build
            </Text>
          )}
        </Pressable>

        {primaryBuild && (
          <Pressable
            onPress={() => setQrRelease(primaryBuild)}
            style={[
              styles.squareBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Ionicons name="qr-code-outline" size={20} color={palette.text} />
          </Pressable>
        )}

        <Pressable
          onPress={handleShare}
          style={[
            styles.squareBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons name="share-social-outline" size={20} color={palette.text} />
        </Pressable>
      </View>

      {/* 4-Column Horizontal Stats Strip */}
      <View
        style={[
          styles.statsBar,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.statCell}>
          <Text style={[styles.statVal, { color: palette.text }]}>
            {app.totalDownloads}
          </Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>
            Downloads
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCell}>
          <Ionicons name="logo-android" size={18} color={palette.primary} />
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Android</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statVal, { color: palette.text }]}>
            {allGroups.length}
          </Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>
            Releases
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <Pressable
          style={styles.statCell}
          onPress={() => app.repoUrl && void Linking.openURL(app.repoUrl)}
        >
          <Ionicons name="logo-github" size={18} color={palette.text} />
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>GitHub</Text>
        </Pressable>
      </View>

      {/* Segmented Channel Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.channelRow}
      >
        {(
          [
            { id: "all", label: "All" },
            { id: "stable", label: "Stable" },
            { id: "prerelease", label: "Pre-release" },
            { id: "deprecated", label: "Deprecated" },
          ] as const
        ).map((tab) => {
          const active = channel === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setChannel(tab.id)}
              style={[
                styles.channelPill,
                {
                  backgroundColor: active ? palette.primarySoft : palette.surface,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: active ? palette.primary : palette.textMuted,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Latest Release Hero Card */}
      {latestGroup && (
        <View
          style={[
            styles.latestCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.latestHeader}>
            <View style={styles.versionRow}>
              <Text style={[styles.versionTitle, { color: palette.text }]}>
                v{latestGroup.version}
              </Text>
              <View
                style={[styles.badge, { backgroundColor: palette.primarySoft }]}
              >
                <Text style={[styles.badgeText, { color: palette.primary }]}>
                  Latest Release
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 11, color: palette.textMuted }}>
              {formatShortDate(latestGroup.createdAt)}
            </Text>
          </View>

          {Boolean(latestGroup.changelog) && (
            <Text style={[styles.changelog, { color: palette.textMuted }]}>
              {latestGroup.changelog}
            </Text>
          )}

          <View style={{ gap: 8, marginTop: 12 }}>
            {latestGroup.releases.map((rel) => {
              const busy = activeDownloadId === rel.id;
              return (
                <View
                  key={rel.id}
                  style={[
                    styles.assetRow,
                    { backgroundColor: palette.surfaceMuted },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.assetName, { color: palette.text }]}
                    >
                      {rel.fileName}
                    </Text>
                    <Text style={{ fontSize: 11, color: palette.textMuted }}>
                      {rel.fileSizeLabel} · {rel.arch}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setQrRelease(rel)}
                    style={{ padding: 6 }}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={18}
                      color={palette.textMuted}
                    />
                  </Pressable>
                  <Pressable
                    disabled={Boolean(activeDownloadId)}
                    onPress={() => void downloadAndInstall(app, rel)}
                    style={[
                      styles.smallDownloadBtn,
                      { backgroundColor: palette.primary },
                    ]}
                  >
                    <Text style={styles.smallDownloadText}>
                      {busy ? `${Math.round(downloadProgress * 100)}%` : "Install"}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Older / Pre-release / Deprecated Accordion */}
      {olderGroups.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
            OLDER &amp; OTHER RELEASES ({olderGroups.length})
          </Text>

          {olderGroups.map((g) => {
            const isOpen = Boolean(expandedVersions[g.version]);
            return (
              <View
                key={g.version}
                style={[
                  styles.accordionItem,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Pressable
                  onPress={() => toggleAccordion(g.version)}
                  style={styles.accordionHeader}
                >
                  <View style={styles.versionRow}>
                    <Text style={[styles.accordionVer, { color: palette.text }]}>
                      v{g.version}
                    </Text>
                    {g.isDeprecated ? (
                      <View
                        style={[styles.badge, { backgroundColor: palette.dangerSoft }]}
                      >
                        <Text style={[styles.badgeText, { color: palette.danger }]}>
                          Deprecated
                        </Text>
                      </View>
                    ) : g.isPrerelease ? (
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: palette.warningSoft },
                        ]}
                      >
                        <Text style={[styles.badgeText, { color: palette.warning }]}>
                          Pre-release
                        </Text>
                      </View>
                    ) : (
                      <Text style={{ fontSize: 11, color: palette.textMuted }}>
                        Stable
                      </Text>
                    )}
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 11, color: palette.textMuted }}>
                      {formatShortDate(g.createdAt)}
                    </Text>
                    <Ionicons
                      name={isOpen ? "chevron-up" : "chevron-down"}
                      size={16}
                      color={palette.textMuted}
                    />
                  </View>
                </Pressable>

                {isOpen && (
                  <View
                    style={[
                      styles.accordionBody,
                      { borderTopColor: palette.border },
                    ]}
                  >
                    {g.isDeprecated && (
                      <View
                        style={[
                          styles.blockedBanner,
                          { backgroundColor: palette.dangerSoft },
                        ]}
                      >
                        <Ionicons
                          name="lock-closed"
                          size={14}
                          color={palette.danger}
                        />
                        <Text
                          style={{
                            flex: 1,
                            fontSize: 12,
                            color: palette.danger,
                            fontWeight: "600",
                          }}
                        >
                          Deprecated version — downloads disabled
                        </Text>
                      </View>
                    )}

                    {Boolean(g.changelog) && (
                      <Text style={[styles.changelog, { color: palette.textMuted }]}>
                        {g.changelog}
                      </Text>
                    )}

                    <View style={{ gap: 8, marginTop: 8 }}>
                      {g.releases.map((rel) => (
                        <View
                          key={rel.id}
                          style={[
                            styles.assetRow,
                            { backgroundColor: palette.surfaceMuted },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.assetName,
                                {
                                  color: rel.isDeprecated
                                    ? palette.textMuted
                                    : palette.text,
                                  textDecorationLine: rel.isDeprecated
                                    ? "line-through"
                                    : "none",
                                },
                              ]}
                            >
                              {rel.fileName}
                            </Text>
                            <Text style={{ fontSize: 11, color: palette.textMuted }}>
                              {rel.fileSizeLabel} · {rel.arch}
                            </Text>
                          </View>

                          {rel.isDeprecated ? (
                            <View
                              style={[
                                styles.badge,
                                { backgroundColor: palette.dangerSoft },
                              ]}
                            >
                              <Text
                                style={[styles.badgeText, { color: palette.danger }]}
                              >
                                Blocked
                              </Text>
                            </View>
                          ) : (
                            <Pressable
                              disabled={Boolean(activeDownloadId)}
                              onPress={() => void downloadAndInstall(app, rel)}
                              style={[
                                styles.smallDownloadBtn,
                                { backgroundColor: palette.primarySoft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.smallDownloadText,
                                  { color: palette.primary },
                                ]}
                              >
                                Install
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Native QR Modal */}
      <Modal
        visible={Boolean(qrRelease)}
        transparent
        animationType="fade"
        onRequestClose={() => setQrRelease(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setQrRelease(null)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              Scan to Download
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
              {app.name} · v{qrRelease?.version}
            </Text>

            <View style={styles.qrFrame}>
              {qrRelease && (
                <QRCode
                  value={buildDownloadUrl(apiBaseUrl, app.slug, qrRelease.id)}
                  size={200}
                  backgroundColor="#ffffff"
                  color="#0f172a"
                />
              )}
            </View>

            <Pressable
              onPress={() => setQrRelease(null)}
              style={[styles.closeModalBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={styles.primaryBtnText}>Done</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  errorText: { fontSize: 15, fontWeight: "600" },
  heroRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  appName: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  appSub: { fontSize: 13, marginTop: 2 },
  tagline: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  primaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  primaryBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  squareBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
  },
  statCell: { flex: 1, alignItems: "center", gap: 3 },
  statVal: { fontSize: 15, fontWeight: "800" },
  statLbl: { fontSize: 11 },
  statDivider: { width: 1, height: 28 },
  channelRow: { gap: 8 },
  channelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  latestCard: { borderRadius: 18, borderWidth: 1, padding: 16 },
  latestHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  versionRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  versionTitle: { fontSize: 16, fontWeight: "800" },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: "700" },
  changelog: { fontSize: 13, lineHeight: 19, marginTop: 10 },
  assetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 11,
    borderRadius: 12,
  },
  assetName: { fontSize: 12, fontWeight: "700" },
  smallDownloadBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallDownloadText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.7 },
  accordionItem: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  accordionVer: { fontSize: 14, fontWeight: "700" },
  accordionBody: { borderTopWidth: 1, padding: 14 },
  blockedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
  },
  modalTitle: { fontSize: 17, fontWeight: "800" },
  qrFrame: {
    marginVertical: 18,
    padding: 14,
    backgroundColor: "#ffffff",
    borderRadius: 16,
  },
  closeModalBtn: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
