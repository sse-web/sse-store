import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, Linking, Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import * as Haptics from "expo-haptics";
import * as ExpoLinking from "expo-linking";
import type {
  ActiveDownloadState,
  ApkAppDTO,
  ApkUser,
  DownloadedApkRecord,
  InstalledAppRecord,
  PendingUpdateItem,
  ReleaseBuildDTO,
} from "../types/apk";
import {
  APP_SCHEME,
  buildDownloadUrl,
  buildMobileLoginUrl,
  fetchApps,
  fetchCurrentUser,
  isNewerVersion,
  pickBestAndroidRelease,
} from "../lib/api";

export type ThemePreference = "dark" | "light" | "system";

export interface StorePalette {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  blue: string;
  blueSoft: string;
}

const DARK_PALETTE: StorePalette = {
  isDark: true,
  bg: "#090b10",
  surface: "#131620",
  surfaceMuted: "#1c202e",
  border: "rgba(255,255,255,0.08)",
  text: "#f8fafc",
  textMuted: "#94a3b8",
  primary: "#10b981",
  primarySoft: "rgba(16,185,129,0.16)",
  danger: "#ef4444",
  dangerSoft: "rgba(239,68,68,0.16)",
  warning: "#f59e0b",
  warningSoft: "rgba(245,158,11,0.16)",
  blue: "#38bdf8",
  blueSoft: "rgba(56,189,248,0.15)",
};

const LIGHT_PALETTE: StorePalette = {
  isDark: false,
  bg: "#f6f8fb",
  surface: "#ffffff",
  surfaceMuted: "#eef2f6",
  border: "rgba(15,23,42,0.09)",
  text: "#0f172a",
  textMuted: "#64748b",
  primary: "#059669",
  primarySoft: "rgba(5,150,105,0.12)",
  danger: "#dc2626",
  dangerSoft: "rgba(220,38,38,0.12)",
  warning: "#d97706",
  warningSoft: "rgba(217,119,6,0.12)",
  blue: "#0284c7",
  blueSoft: "rgba(2,132,199,0.12)",
};

const KEY_THEME = "@sse_store_theme";
const KEY_DOWNLOADS = "@sse_store_downloads";
const KEY_INSTALLED = "@sse_store_installed_apps";
const KEY_AUTH_TOKEN = "@sse_store_auth_token";
const KEY_AUTH_USER = "@sse_store_auth_user";

interface StoreContextValue {
  // Catalog
  apps: ApkAppDTO[];
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;

  // Auth (SSE Accounts)
  user: ApkUser | null;
  authToken: string | null;
  authLoading: boolean;
  signInWithSSE: () => Promise<void>;
  signOut: () => Promise<void>;

  // Theme
  themePref: ThemePreference;
  setThemePref: (pref: ThemePreference) => Promise<void>;
  palette: StorePalette;

  // Downloads & Built-in APK Installer
  downloads: DownloadedApkRecord[];
  activeDownload: ActiveDownloadState | null;
  downloadAndInstall: (app: ApkAppDTO, release: ReleaseBuildDTO) => Promise<void>;
  cancelActiveDownload: () => Promise<void>;
  installLocalApk: (record: DownloadedApkRecord) => Promise<void>;
  deleteLocalApk: (id: string) => Promise<void>;
  clearAllCache: () => Promise<void>;
  openUnknownSourcesSettings: () => Promise<void>;

  // Installed SSE App Manager & Updates
  installedApps: Record<string, InstalledAppRecord>;
  pendingUpdates: PendingUpdateItem[];
  removeTrackedApp: (slug: string) => Promise<void>;
  openInstalledApp: (packageName?: string | null) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [apps, setApps] = useState<ApkAppDTO[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [themePref, setThemePrefState] = useState<ThemePreference>("dark");
  const [downloads, setDownloads] = useState<DownloadedApkRecord[]>([]);
  const [installedApps, setInstalledApps] = useState<Record<string, InstalledAppRecord>>({});
  const [activeDownload, setActiveDownload] = useState<ActiveDownloadState | null>(null);

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<ApkUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const downloadTaskRef = useRef<FileSystem.DownloadResumable | null>(null);
  const speedTrackerRef = useRef<{ lastTime: number; lastBytes: number }>({
    lastTime: 0,
    lastBytes: 0,
  });

  // Load persisted state
  useEffect(() => {
    (async () => {
      try {
        const [savedTheme, savedDownloads, savedInstalled, savedToken, savedUser] =
          await Promise.all([
            AsyncStorage.getItem(KEY_THEME),
            AsyncStorage.getItem(KEY_DOWNLOADS),
            AsyncStorage.getItem(KEY_INSTALLED),
            AsyncStorage.getItem(KEY_AUTH_TOKEN),
            AsyncStorage.getItem(KEY_AUTH_USER),
          ]);

        if (savedTheme === "dark" || savedTheme === "light" || savedTheme === "system") {
          setThemePrefState(savedTheme);
        }
        if (savedDownloads) {
          const parsed = JSON.parse(savedDownloads);
          if (Array.isArray(parsed)) setDownloads(parsed);
        }
        if (savedInstalled) {
          const parsed = JSON.parse(savedInstalled);
          if (parsed && typeof parsed === "object") setInstalledApps(parsed);
        }
        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            /* ignore */
          }
        }
        if (savedToken) {
          setAuthToken(savedToken);
          const freshUser = await fetchCurrentUser(savedToken).catch(() => null);
          if (freshUser) {
            setUser(freshUser);
            await AsyncStorage.setItem(KEY_AUTH_USER, JSON.stringify(freshUser));
          }
        }
      } catch {
        /* ignore storage read errors */
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  // Handle SSE Accounts OAuth deep-link callback: sse.world.store://auth?token=...
  const handleAuthDeepLink = useCallback(async (url: string | null) => {
    if (!url || !url.startsWith(`${APP_SCHEME}://auth`)) return;
    try {
      const parsed = ExpoLinking.parse(url);
      const token =
        typeof parsed.queryParams?.token === "string"
          ? parsed.queryParams.token
          : null;
      const err =
        typeof parsed.queryParams?.error === "string"
          ? parsed.queryParams.error
          : null;

      if (err) {
        Alert.alert("Sign-In Error", err);
        return;
      }
      if (!token) return;

      setAuthLoading(true);
      setAuthToken(token);
      await AsyncStorage.setItem(KEY_AUTH_TOKEN, token);

      const profile = await fetchCurrentUser(token);
      if (profile) {
        setUser(profile);
        await AsyncStorage.setItem(KEY_AUTH_USER, JSON.stringify(profile));
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      } else {
        Alert.alert("Sign-In Incomplete", "Could not verify your SSE Account session.");
      }
    } catch {
      /* ignore malformed deep link */
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    ExpoLinking.getInitialURL().then((u) => void handleAuthDeepLink(u));
    const sub = ExpoLinking.addEventListener("url", (event) => {
      void handleAuthDeepLink(event.url);
    });
    return () => sub.remove();
  }, [handleAuthDeepLink]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const list = await fetchApps(authToken);
      setApps(list);
    } catch (err: unknown) {
      setCatalogError(err instanceof Error ? err.message : "Could not reach SSE Store");
    } finally {
      setCatalogLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const signInWithSSE = useCallback(async () => {
    try {
      await Linking.openURL(buildMobileLoginUrl());
    } catch {
      Alert.alert("Browser Error", "Could not open browser for SSE Accounts sign-in.");
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await Promise.all([
      AsyncStorage.removeItem(KEY_AUTH_TOKEN),
      AsyncStorage.removeItem(KEY_AUTH_USER),
    ]);
  }, []);

  const setThemePref = useCallback(async (pref: ThemePreference) => {
    setThemePrefState(pref);
    await AsyncStorage.setItem(KEY_THEME, pref);
  }, []);

  const persistDownloads = useCallback(async (next: DownloadedApkRecord[]) => {
    setDownloads(next);
    await AsyncStorage.setItem(KEY_DOWNLOADS, JSON.stringify(next));
  }, []);

  const persistInstalled = useCallback(
    async (next: Record<string, InstalledAppRecord>) => {
      setInstalledApps(next);
      await AsyncStorage.setItem(KEY_INSTALLED, JSON.stringify(next));
    },
    []
  );

  const openUnknownSourcesSettings = useCallback(async () => {
    if (Platform.OS !== "android") return;
    try {
      await IntentLauncher.startActivityAsync(
        "android.settings.MANAGE_UNKNOWN_APP_SOURCES",
        { data: `package:${APP_SCHEME}` }
      );
    } catch {
      await Linking.openSettings().catch(() => {});
    }
  }, []);

  const installLocalApk = useCallback(
    async (record: DownloadedApkRecord) => {
      const info = await FileSystem.getInfoAsync(record.localUri);
      if (!info.exists) {
        Alert.alert(
          "APK Missing",
          "This APK was cleared from device cache. Please download it again."
        );
        return;
      }

      if (Platform.OS !== "android") {
        Alert.alert("Android Only", "Direct APK installation is supported on Android.");
        return;
      }

      try {
        const contentUri = await FileSystem.getContentUriAsync(record.localUri);
        await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
          data: contentUri,
          type: "application/vnd.android.package-archive",
          flags: 1 | 268435456, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
        });
      } catch {
        Alert.alert(
          "Allow Unknown Apps",
          "Grant 'Install unknown apps' permission to SSE Store so it can install & update SSE apps.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => void openUnknownSourcesSettings(),
            },
          ]
        );
      }
    },
    [openUnknownSourcesSettings]
  );

  const cancelActiveDownload = useCallback(async () => {
    try {
      if (downloadTaskRef.current) {
        await downloadTaskRef.current.cancelAsync();
      }
    } catch {
      /* ignore cancel error */
    } finally {
      downloadTaskRef.current = null;
      setActiveDownload(null);
    }
  }, []);

  const downloadAndInstall = useCallback(
    async (app: ApkAppDTO, release: ReleaseBuildDTO) => {
      if (release.isDeprecated) {
        Alert.alert(
          "Deprecated Version",
          release.deprecationReason || "This build is deprecated and blocked."
        );
        return;
      }
      if (activeDownload) {
        Alert.alert(
          "Download in Progress",
          `Downloading ${activeDownload.appName} v${activeDownload.version}. Cancel it first to start another.`
        );
        return;
      }

      const dir = `${FileSystem.cacheDirectory}sse-apks/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

      const safeFileName = (
        release.fileName || `${app.slug}-v${release.version}.apk`
      ).replace(/[^a-zA-Z0-9._-]/g, "_");
      const destUri = `${dir}${safeFileName}`;
      const remoteUrl = buildDownloadUrl(app.slug, release.id);

      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      speedTrackerRef.current = { lastTime: Date.now(), lastBytes: 0 };
      setActiveDownload({
        appSlug: app.slug,
        appName: app.name,
        releaseId: release.id,
        version: release.version,
        fileName: release.fileName,
        progress: 0,
        bytesWritten: 0,
        totalBytes: 0,
        speedBps: 0,
        stage: "connecting",
      });

      try {
        const task = FileSystem.createDownloadResumable(
          remoteUrl,
          destUri,
          { headers },
          (p) => {
            const now = Date.now();
            const dt = (now - speedTrackerRef.current.lastTime) / 1000;
            let speed = 0;
            if (dt >= 0.25) {
              const db = p.totalBytesWritten - speedTrackerRef.current.lastBytes;
              speed = Math.max(0, db / dt);
              speedTrackerRef.current = {
                lastTime: now,
                lastBytes: p.totalBytesWritten,
              };
            }
            const ratio =
              p.totalBytesExpectedToWrite > 0
                ? Math.min(1, p.totalBytesWritten / p.totalBytesExpectedToWrite)
                : 0;
            setActiveDownload((prev) =>
              prev
                ? {
                    ...prev,
                    stage: "downloading",
                    progress: ratio,
                    bytesWritten: p.totalBytesWritten,
                    totalBytes: Math.max(0, p.totalBytesExpectedToWrite),
                    speedBps: speed > 0 ? speed : prev.speedBps,
                  }
                : null
            );
          }
        );

        downloadTaskRef.current = task;
        const result = await task.downloadAsync();
        downloadTaskRef.current = null;

        // If user cancelled, result is undefined
        if (!result) {
          return;
        }
        if (result.status !== 200 && result.status !== 206) {
          throw new Error(
            result.status === 403
              ? "This version is deprecated and blocked by SSE Store."
              : `Download failed (HTTP ${result.status})`
          );
        }

        setActiveDownload((prev) =>
          prev ? { ...prev, progress: 1, stage: "installing" } : null
        );

        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );

        const record: DownloadedApkRecord = {
          id: `${app.slug}-${release.id}`,
          slug: app.slug,
          appName: app.name,
          version: release.version,
          fileName: release.fileName,
          fileSize: release.fileSize,
          localUri: result.uri,
          downloadedAt: new Date().toISOString(),
          accent: app.accent || "#10b981",
          icon: app.icon,
          iconSvg: app.iconSvg,
          sha256: release.sha256,
        };

        const nextDownloads = [
          record,
          ...downloads.filter((d) => d.id !== record.id),
        ].slice(0, 40);
        await persistDownloads(nextDownloads);

        // Track as installed/managed SSE app for Update Manager
        const nextInstalled: Record<string, InstalledAppRecord> = {
          ...installedApps,
          [app.slug]: {
            slug: app.slug,
            appName: app.name,
            packageName: app.packageName || `sse.world.${app.slug}`,
            installedVersion: release.version,
            installedReleaseId: release.id,
            installedAt: new Date().toISOString(),
            accent: app.accent || "#10b981",
            icon: app.icon,
            iconSvg: app.iconSvg,
          },
        };
        await persistInstalled(nextInstalled);

        await installLocalApk(record);
      } catch (err: unknown) {
        if (downloadTaskRef.current === null) {
          // Was cancelled by user
          return;
        }
        Alert.alert(
          "Download Failed",
          err instanceof Error ? err.message : "Could not download APK."
        );
      } finally {
        downloadTaskRef.current = null;
        setActiveDownload(null);
      }
    },
    [
      activeDownload,
      authToken,
      downloads,
      installLocalApk,
      installedApps,
      persistDownloads,
      persistInstalled,
    ]
  );

  const deleteLocalApk = useCallback(
    async (id: string) => {
      const target = downloads.find((d) => d.id === id);
      if (target) {
        await FileSystem.deleteAsync(target.localUri, { idempotent: true }).catch(
          () => {}
        );
      }
      await persistDownloads(downloads.filter((d) => d.id !== id));
    },
    [downloads, persistDownloads]
  );

  const clearAllCache = useCallback(async () => {
    const dir = `${FileSystem.cacheDirectory}sse-apks/`;
    await FileSystem.deleteAsync(dir, { idempotent: true }).catch(() => {});
    await persistDownloads([]);
  }, [persistDownloads]);

  const removeTrackedApp = useCallback(
    async (slug: string) => {
      const next = { ...installedApps };
      delete next[slug];
      await persistInstalled(next);
    },
    [installedApps, persistInstalled]
  );

  const openInstalledApp = useCallback(async (packageName?: string | null) => {
    if (!packageName || Platform.OS !== "android") return;
    try {
      await Linking.openURL(`${packageName}://`);
    } catch {
      Alert.alert(
        "App Installed",
        `Open ${packageName} from your Android app drawer.`
      );
    }
  }, []);

  // Compute pending updates across all tracked SSE apps
  const pendingUpdates = useMemo<PendingUpdateItem[]>(() => {
    const list: PendingUpdateItem[] = [];
    for (const app of apps) {
      const inst = installedApps[app.slug];
      if (!inst) continue;
      const best = pickBestAndroidRelease(app.releases);
      if (best && isNewerVersion(best.version, inst.installedVersion)) {
        list.push({ app, installed: inst, latestRelease: best });
      }
    }
    return list;
  }, [apps, installedApps]);

  const palette = useMemo<StorePalette>(() => {
    const dark =
      themePref === "dark" ||
      (themePref === "system" && systemScheme !== "light");
    return dark ? DARK_PALETTE : LIGHT_PALETTE;
  }, [themePref, systemScheme]);

  return (
    <StoreContext.Provider
      value={{
        apps,
        catalogLoading,
        catalogError,
        refreshCatalog,
        user,
        authToken,
        authLoading,
        signInWithSSE,
        signOut,
        themePref,
        setThemePref,
        palette,
        downloads,
        activeDownload,
        downloadAndInstall,
        cancelActiveDownload,
        installLocalApk,
        deleteLocalApk,
        clearAllCache,
        openUnknownSourcesSettings,
        installedApps,
        pendingUpdates,
        removeTrackedApp,
        openInstalledApp,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
