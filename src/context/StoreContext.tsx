import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Alert, Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import * as Haptics from "expo-haptics";
import type {
  ApkAppDTO,
  DownloadedApkRecord,
  ReleaseBuildDTO,
} from "../types/apk";
import {
  DEFAULT_API_BASE_URL,
  buildDownloadUrl,
  normalizeBaseUrl,
} from "../lib/api";

export type ThemePreference = "dark" | "light" | "system";

export interface BentoPalette {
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
}

const DARK_PALETTE: BentoPalette = {
  isDark: true,
  bg: "#0b0c10",
  surface: "#161820",
  surfaceMuted: "#1e212b",
  border: "rgba(255,255,255,0.08)",
  text: "#f8fafc",
  textMuted: "#94a3b8",
  primary: "#10b981",
  primarySoft: "rgba(16,185,129,0.16)",
  danger: "#ef4444",
  dangerSoft: "rgba(239,68,68,0.16)",
  warning: "#f59e0b",
  warningSoft: "rgba(245,158,11,0.16)",
};

const LIGHT_PALETTE: BentoPalette = {
  isDark: false,
  bg: "#f8fafc",
  surface: "#ffffff",
  surfaceMuted: "#f1f5f9",
  border: "rgba(15,23,42,0.09)",
  text: "#0f172a",
  textMuted: "#64748b",
  primary: "#10b981",
  primarySoft: "rgba(16,185,129,0.12)",
  danger: "#dc2626",
  dangerSoft: "rgba(220,38,38,0.12)",
  warning: "#d97706",
  warningSoft: "rgba(217,119,6,0.12)",
};

const KEY_API_URL = "@sse_apk_api_url";
const KEY_THEME = "@sse_apk_theme";
const KEY_DOWNLOADS = "@sse_apk_downloads";

interface StoreContextValue {
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => Promise<void>;
  themePref: ThemePreference;
  setThemePref: (pref: ThemePreference) => Promise<void>;
  palette: BentoPalette;
  downloads: DownloadedApkRecord[];
  activeDownloadId: string | null;
  downloadProgress: number;
  downloadAndInstall: (app: ApkAppDTO, release: ReleaseBuildDTO) => Promise<void>;
  installLocalApk: (record: DownloadedApkRecord) => Promise<void>;
  deleteLocalApk: (id: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [apiBaseUrl, setApiBaseUrlState] = useState(DEFAULT_API_BASE_URL);
  const [themePref, setThemePrefState] = useState<ThemePreference>("dark");
  const [downloads, setDownloads] = useState<DownloadedApkRecord[]>([]);
  const [activeDownloadId, setActiveDownloadId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);

  useEffect(() => {
    (async () => {
      try {
        const [savedUrl, savedTheme, savedDownloads] = await Promise.all([
          AsyncStorage.getItem(KEY_API_URL),
          AsyncStorage.getItem(KEY_THEME),
          AsyncStorage.getItem(KEY_DOWNLOADS),
        ]);
        if (savedUrl) setApiBaseUrlState(normalizeBaseUrl(savedUrl));
        if (
          savedTheme === "dark" ||
          savedTheme === "light" ||
          savedTheme === "system"
        ) {
          setThemePrefState(savedTheme);
        }
        if (savedDownloads) {
          const parsed: DownloadedApkRecord[] = JSON.parse(savedDownloads);
          if (Array.isArray(parsed)) setDownloads(parsed);
        }
      } catch {
        /* ignore storage read errors */
      }
    })();
  }, []);

  const setApiBaseUrl = useCallback(async (url: string) => {
    const normalized = normalizeBaseUrl(url);
    setApiBaseUrlState(normalized);
    await AsyncStorage.setItem(KEY_API_URL, normalized);
  }, []);

  const setThemePref = useCallback(async (pref: ThemePreference) => {
    setThemePrefState(pref);
    await AsyncStorage.setItem(KEY_THEME, pref);
  }, []);

  const persistDownloads = useCallback(async (next: DownloadedApkRecord[]) => {
    setDownloads(next);
    await AsyncStorage.setItem(KEY_DOWNLOADS, JSON.stringify(next));
  }, []);

  const installLocalApk = useCallback(async (record: DownloadedApkRecord) => {
    const info = await FileSystem.getInfoAsync(record.localUri);
    if (!info.exists) {
      Alert.alert(
        "File Missing",
        "This APK was cleared from cache. Please download it again."
      );
      return;
    }

    if (Platform.OS !== "android") {
      Alert.alert(
        "Android Only",
        "Direct APK installation is supported on Android devices."
      );
      return;
    }

    try {
      const contentUri = await FileSystem.getContentUriAsync(record.localUri);
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        type: "application/vnd.android.package-archive",
        flags: 1 | 268435456, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
      });
    } catch (err: unknown) {
      Alert.alert(
        "Installer Error",
        err instanceof Error
          ? err.message
          : "Enable 'Install unknown apps' for SSE Store in Android settings."
      );
    }
  }, []);

  const downloadAndInstall = useCallback(
    async (app: ApkAppDTO, release: ReleaseBuildDTO) => {
      if (release.isDeprecated) {
        Alert.alert(
          "Deprecated Version",
          "This build has been deprecated and cannot be downloaded."
        );
        return;
      }
      if (activeDownloadId) {
        Alert.alert("Download in Progress", "Please wait for the current download to finish.");
        return;
      }

      const dir = `${FileSystem.cacheDirectory}sse-apks/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

      const safeFileName = (release.fileName || `${app.slug}-v${release.version}.apk`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );
      const destUri = `${dir}${safeFileName}`;
      const remoteUrl = buildDownloadUrl(apiBaseUrl, app.slug, release.id);

      setActiveDownloadId(release.id);
      setDownloadProgress(0);

      try {
        const downloadResumable = FileSystem.createDownloadResumable(
          remoteUrl,
          destUri,
          {},
          (progress) => {
            if (progress.totalBytesExpectedToWrite > 0) {
              setDownloadProgress(
                Math.min(
                  1,
                  progress.totalBytesWritten / progress.totalBytesExpectedToWrite
                )
              );
            }
          }
        );

        const result = await downloadResumable.downloadAsync();
        if (!result || (result.status !== 200 && result.status !== 206)) {
          throw new Error(
            result?.status === 403
              ? "This version is deprecated and blocked by the server."
              : `Download failed (HTTP ${result?.status || "error"})`
          );
        }

        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );

        const record: DownloadedApkRecord = {
          id: `${app.slug}-${release.id}`,
          slug: app.slug,
          appName: app.name,
          version: release.version,
          fileName: release.fileName,
          fileSizeLabel: release.fileSizeLabel,
          localUri: result.uri,
          downloadedAt: new Date().toISOString(),
          accentColor: app.accentColor || "#10b981",
          iconUrl: app.iconUrl || "",
        };

        const filtered = downloads.filter((d) => d.id !== record.id);
        await persistDownloads([record, ...filtered].slice(0, 30));

        await installLocalApk(record);
      } catch (err: unknown) {
        Alert.alert(
          "Download Failed",
          err instanceof Error ? err.message : "Could not download APK."
        );
      } finally {
        setActiveDownloadId(null);
        setDownloadProgress(0);
      }
    },
    [activeDownloadId, apiBaseUrl, downloads, installLocalApk, persistDownloads]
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

  const palette = useMemo<BentoPalette>(() => {
    const dark =
      themePref === "dark" ||
      (themePref === "system" && systemScheme !== "light");
    return dark ? DARK_PALETTE : LIGHT_PALETTE;
  }, [themePref, systemScheme]);

  return (
    <StoreContext.Provider
      value={{
        apiBaseUrl,
        setApiBaseUrl,
        themePref,
        setThemePref,
        palette,
        downloads,
        activeDownloadId,
        downloadProgress,
        downloadAndInstall,
        installLocalApk,
        deleteLocalApk,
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
