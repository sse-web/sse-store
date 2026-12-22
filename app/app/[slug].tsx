import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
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
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { useStore } from "../../src/context/StoreContext";
import {
  API_BASE_URL,
  buildDownloadUrl,
  fetchAppBySlug,
  formatBytes,
  formatShortDate,
  formatSpeed,
  groupReleasesByVersion,
  isNewerVersion,
  pickBestAndroidRelease,
} from "../../src/lib/api";
import { AppIcon } from "../../src/components/AppIcon";
import { CircularDownloadRing } from "../../src/components/CircularDownloadRing";
import type { ApkAppDTO, ReleaseBuildDTO } from "../../src/types/apk";

type ChannelTab = "all" | "stable" | "prerelease" | "deprecated";

const SCREEN_WIDTH = Dimensions.get("window").width;

export default function AppDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const navigation = useNavigation();
  const router = useRouter();
  const {
    apps,
    authToken,
    palette,
    activeDownload,
    downloadAndInstall,
    cancelActiveDownload,
    installedApps,
    openInstalledApp,
  } = useStore();

  const [app, setApp] = useState<ApkAppDTO | null>(() => {
    return apps.find((a) => a.slug === slug) || null;
  });
  const [loading, setLoading] = useState(!app);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<ChannelTab>("all");
  const [expandedVersions, setExpandedVersions] = useState<Record<string, boolean>>({});
  const [qrRelease, setQrRelease] = useState<ReleaseBuildDTO | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!slug) return;
      if (isRefresh) setRefreshing(true);
      else if (!app) setLoading(true);
      setError(null);
      try {
        const fetched = await fetchAppBySlug(String(slug), authToken);
        setApp(fetched);
        navigation.setOptions({ title: fetched.name });
      } catch (err: unknown) {
        if (!app) {
          setError(err instanceof Error ? err.message : "Could not load app");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [app, authToken, navigation, slug]
  );

  useEffect(() => {
    void load(false);
  }, [slug]);

  const primaryBuild = useMemo(
    () => (app ? pickBestAndroidRelease(app.releases) : null),
    [app]
  );

  const allGroups = useMemo(
    () => (app ? groupReleasesByVersion(app.releases, app.releaseNotes) : []),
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

  const similarApps = useMemo(() => {
    if (!app) return [];
    return apps
      .filter((a) => a.slug !== app.slug)
      .sort((a, b) => {
        const aSame = a.category === app.category ? 1 : 0;
        const bSame = b.category === app.category ? 1 : 0;
        if (bSame !== aSame) return bSame - aSame;
        return (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0);
      })
      .slice(0, 6);
  }, [app, apps]);

  const toggleAccordion = (ver: string) => {
    setExpandedVersions((prev) => ({ ...prev, [ver]: !prev[ver] }));
  };

  const handleShare = async () => {
    if (!app) return;
    await Share.share({
      title: `${app.name} — SSE Store`,
      message: `Download ${app.name} on SSE Store: ${API_BASE_URL}/app/${app.slug}`,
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

  const inst = installedApps[app.slug];
  const hasUpdate = Boolean(
    inst && primaryBuild && isNewerVersion(primaryBuild.version, inst.installedVersion)
  );
  const isDownloadingThis = activeDownload?.appSlug === app.slug;
  const effectiveWhatsNew =
    app.whatsNew?.trim() ||
    latestGroup?.changelog?.trim() ||
    "";
  const minAndroid =
    app.minAndroidVersion || primaryBuild?.minOsVersion || "Android 8.0+";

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
      {/* Play Store App Identity Header with Circular Download Ring */}
      <View style={styles.heroRow}>
        <CircularDownloadRing
          size={74}
          progress={isDownloadingThis ? activeDownload?.progress || 0 : 0}
          active={isDownloadingThis}
          color={palette.primary}
          trackColor={palette.border}
        >
          <AppIcon
            name={app.name}
            icon={app.icon}
            iconSvg={app.iconSvg}
            accent={app.accent}
            size={74}
          />
        </CircularDownloadRing>

        <View style={{ flex: 1 }}>
          <View style={styles.titleBadgeRow}>
            <Text style={[styles.appName, { color: palette.text }]} numberOfLines={2}>
              {app.name}
            </Text>
          </View>
          <Text style={[styles.devName, { color: palette.primary }]}>
            {app.developerName || "SSE World Labs"}
          </Text>
          <Text style={[styles.appSub, { color: palette.textMuted }]}>
            {app.category || "SSE App"}
            {app.recommended ? " · Editor's Choice" : ""}
            {app.githubSync?.enabled ? " · Verified" : ""}
          </Text>
        </View>
      </View>

      {/* Play Store Primary CTA + Progress Bar */}
      <View style={{ gap: 10 }}>
        {isDownloadingThis && activeDownload ? (
          <View style={{ gap: 8 }}>
            <View style={styles.ctaRow}>
              <Pressable
                onPress={() => void cancelActiveDownload()}
                style={[
                  styles.cancelFullBtn,
                  { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
                ]}
              >
                <Ionicons name="close-circle-outline" size={18} color={palette.danger} />
                <Text style={[styles.cancelFullText, { color: palette.danger }]}>
                  Cancel Download
                </Text>
              </Pressable>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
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
            <View style={styles.progressMetaRow}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: palette.primary }}>
                {activeDownload.stage === "installing"
                  ? "Opening Built-in APK Installer..."
                  : activeDownload.stage === "connecting"
                    ? "Connecting to SSE Store..."
                    : `${Math.round(activeDownload.progress * 100)}% · ${formatBytes(activeDownload.bytesWritten)}${activeDownload.totalBytes > 0 ? ` / ${formatBytes(activeDownload.totalBytes)}` : ""}`}
              </Text>
              {activeDownload.speedBps > 0 && activeDownload.stage === "downloading" && (
                <Text style={{ fontSize: 12, color: palette.textMuted, fontWeight: "600" }}>
                  {formatSpeed(activeDownload.speedBps)}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.ctaRow}>
            {inst && !hasUpdate && (
              <Pressable
                onPress={() => void openInstalledApp(inst.packageName)}
                style={[
                  styles.secondaryCta,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={{ color: palette.text, fontSize: 14, fontWeight: "700" }}>
                  Open
                </Text>
              </Pressable>
            )}

            <Pressable
              disabled={!primaryBuild || Boolean(activeDownload)}
              onPress={() => primaryBuild && void downloadAndInstall(app, primaryBuild)}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: primaryBuild ? palette.primary : palette.surfaceMuted,
                  opacity: activeDownload ? 0.5 : 1,
                },
              ]}
            >
              {primaryBuild ? (
                <>
                  <Ionicons
                    name={hasUpdate ? "arrow-up-circle-outline" : "download-outline"}
                    size={18}
                    color="#ffffff"
                  />
                  <Text style={styles.primaryBtnText} numberOfLines={1}>
                    {hasUpdate
                      ? `Update to v${primaryBuild.version}`
                      : inst
                        ? `Reinstall v${primaryBuild.version}`
                        : `Install v${primaryBuild.version}`}
                  </Text>
                </>
              ) : (
                <Text style={[styles.primaryBtnText, { color: palette.textMuted }]}>
                  No Active APK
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
        )}
      </View>

      {/* Play Store 4-Column Stats Bar */}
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
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Downloads</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statVal, { color: palette.text }]} numberOfLines={1}>
            {primaryBuild?.fileSize || "—"}
          </Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>APK Size</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statVal, { color: palette.text }]} numberOfLines={1}>
            {minAndroid.replace("Android ", "")}
          </Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Min Android</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statVal, { color: palette.text }]} numberOfLines={1}>
            {app.contentRating || "All"}
          </Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Rated</Text>
        </View>
      </View>

      {/* App Photos / Screenshots Carousel (supports data:image base64 + URLs) */}
      {app.screenshots.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Screenshots
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {app.screenshots.map((photo, idx) => (
              <Pressable
                key={idx}
                onPress={() => setLightboxPhoto(photo)}
                style={[
                  styles.screenshotFrame,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Image
                  source={{ uri: photo }}
                  style={styles.screenshotImg}
                  resizeMode="cover"
                />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* What's New & Fixes */}
      {Boolean(effectiveWhatsNew) && (
        <View
          style={[
            styles.whatsNewCard,
            { backgroundColor: palette.primarySoft, borderColor: `${palette.primary}55` },
          ]}
        >
          <View style={styles.whatsNewHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="sparkles" size={16} color={palette.primary} />
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                What's New &amp; Fixes
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: palette.textMuted }}>
              {formatShortDate(app.updatedAt)}
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: palette.text }]}>
            {effectiveWhatsNew}
          </Text>
        </View>
      )}

      {/* About This App & Specs */}
      <View
        style={[
          styles.infoCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          About this app
        </Text>
        <Text style={[styles.bodyText, { color: palette.textMuted }]}>
          {app.description || app.tagline || "Official SSE ecosystem application."}
        </Text>

        {app.tags.length > 0 && (
          <View style={styles.tagsWrap}>
            {app.tags.map((tag) => (
              <View
                key={tag}
                style={[
                  styles.tagChip,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: palette.textMuted }}>
                  #{tag}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={[styles.specGrid, { borderTopColor: palette.border }]}>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Version</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {primaryBuild ? `v${primaryBuild.version}` : "—"}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Released On</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {formatShortDate(app.releasedAt || app.createdAt)}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Updated On</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {formatShortDate(app.updatedAt)}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Required OS</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {minAndroid}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Package ID</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {app.packageName || `sse.world.${app.slug}`}
            </Text>
          </View>
          <View style={styles.specRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>Offered By</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
              {app.developerName || "SSE World Labs"}
            </Text>
          </View>
        </View>

        {(app.githubUrl || app.websiteUrl) && (
          <View style={styles.linksRow}>
            {app.websiteUrl && (
              <Pressable
                onPress={() => void Linking.openURL(app.websiteUrl!)}
                style={[styles.linkBtn, { backgroundColor: palette.surfaceMuted }]}
              >
                <Ionicons name="globe-outline" size={14} color={palette.text} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
                  Website
                </Text>
              </Pressable>
            )}
            {app.githubUrl && (
              <Pressable
                onPress={() => void Linking.openURL(app.githubUrl!)}
                style={[styles.linkBtn, { backgroundColor: palette.surfaceMuted }]}
              >
                <Ionicons name="logo-github" size={14} color={palette.text} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: palette.text }}>
                  Source Code
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* Release Channels */}
      <View style={{ gap: 10 }}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          All Releases ({allGroups.length})
        </Text>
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
      </View>

      {/* Latest Release Card */}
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
              <View style={[styles.badge, { backgroundColor: palette.primarySoft }]}>
                <Text style={[styles.badgeText, { color: palette.primary }]}>
                  Latest
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 11, color: palette.textMuted }}>
              {formatShortDate(latestGroup.createdAt)}
            </Text>
          </View>

          <View style={{ gap: 8, marginTop: 12 }}>
            {latestGroup.releases.map((rel) => {
              const busy = activeDownload?.releaseId === rel.id;
              return (
                <View
                  key={rel.id}
                  style={[styles.assetRow, { backgroundColor: palette.surfaceMuted }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.assetName, { color: palette.text }]}
                    >
                      {rel.fileName}
                    </Text>
                    <Text style={{ fontSize: 11, color: palette.textMuted }}>
                      {rel.fileSize} · {rel.arch} · {rel.platform}
                    </Text>
                  </View>
                  <Pressable onPress={() => setQrRelease(rel)} style={{ padding: 6 }}>
                    <Ionicons
                      name="qr-code-outline"
                      size={18}
                      color={palette.textMuted}
                    />
                  </Pressable>
                  <Pressable
                    disabled={Boolean(activeDownload)}
                    onPress={() => void downloadAndInstall(app, rel)}
                    style={[
                      styles.smallDownloadBtn,
                      { backgroundColor: palette.primary },
                    ]}
                  >
                    <Text style={styles.smallDownloadText}>
                      {busy
                        ? `${Math.round((activeDownload?.progress || 0) * 100)}%`
                        : "Install"}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Older / Other Versions Accordion */}
      {olderGroups.length > 0 && (
        <View style={{ gap: 8 }}>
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
                        style={[styles.badge, { backgroundColor: palette.warningSoft }]}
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
                    {Boolean(g.changelog) && (
                      <Text
                        style={[
                          styles.bodyText,
                          { color: palette.textMuted, marginBottom: 10 },
                        ]}
                      >
                        {g.changelog}
                      </Text>
                    )}
                    <View style={{ gap: 8 }}>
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
                              {rel.fileSize} · {rel.arch}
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
                              disabled={Boolean(activeDownload)}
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

      {/* Recommended & Similar Apps */}
      {similarApps.length > 0 && (
        <View style={{ gap: 10, marginTop: 4 }}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            More SSE Apps
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {similarApps.map((sim) => (
              <Pressable
                key={sim.slug}
                onPress={() => router.push(`/app/${sim.slug}`)}
                style={[
                  styles.simCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <AppIcon
                  name={sim.name}
                  icon={sim.icon}
                  iconSvg={sim.iconSvg}
                  accent={sim.accent}
                  size={48}
                />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 12, fontWeight: "700", color: palette.text }}
                >
                  {sim.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 10, color: palette.textMuted }}
                >
                  {sim.category}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Full-Screen Screenshot Lightbox */}
      <Modal
        visible={Boolean(lightboxPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxPhoto(null)}
      >
        <Pressable
          style={styles.lightboxBackdrop}
          onPress={() => setLightboxPhoto(null)}
        >
          {lightboxPhoto && (
            <Image
              source={{ uri: lightboxPhoto }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          )}
          <Pressable
            onPress={() => setLightboxPhoto(null)}
            style={styles.lightboxClose}
          >
            <Ionicons name="close" size={24} color="#ffffff" />
          </Pressable>
        </Pressable>
      </Modal>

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
                  value={buildDownloadUrl(app.slug, qrRelease.id)}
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
  content: { padding: 16, gap: 16, paddingBottom: 44 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  errorText: { fontSize: 15, fontWeight: "600" },
  heroRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  titleBadgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  appName: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  devName: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  appSub: { fontSize: 12, marginTop: 2 },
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
  secondaryCta: {
    paddingHorizontal: 18,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelFullBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  cancelFullText: { fontSize: 14, fontWeight: "700" },
  primaryBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  squareBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: { height: 6, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  progressMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
  },
  statCell: { flex: 1, alignItems: "center", gap: 3, paddingHorizontal: 4 },
  statVal: { fontSize: 13, fontWeight: "800" },
  statLbl: { fontSize: 10 },
  statDivider: { width: 1, height: 28 },
  sectionTitle: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  screenshotFrame: {
    width: 156,
    height: 270,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  screenshotImg: { width: "100%", height: "100%" },
  whatsNewCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 8,
  },
  whatsNewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  infoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  bodyText: { fontSize: 13, lineHeight: 20 },
  tagsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  specGrid: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 4,
    gap: 9,
  },
  specRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linksRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  linkBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  channelRow: { gap: 8 },
  channelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  latestCard: { borderRadius: 18, borderWidth: 1, padding: 15 },
  latestHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  versionRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  versionTitle: { fontSize: 16, fontWeight: "800" },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: "700" },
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
  simCard: {
    width: 108,
    borderRadius: 15,
    borderWidth: 1,
    padding: 11,
    alignItems: "center",
    gap: 6,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxImg: {
    width: SCREEN_WIDTH - 24,
    height: "82%",
  },
  lightboxClose: {
    position: "absolute",
    top: 48,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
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
