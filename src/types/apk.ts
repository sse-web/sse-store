export type PlatformId = "android" | "windows" | "macos" | "linux" | "ios" | "other";

export interface ReleaseBuildDTO {
  id: string;
  version: string;
  platform: PlatformId;
  fileFormat: string;
  arch: string;
  edition: string;
  fileName: string;
  fileSizeBytes: number;
  fileSizeLabel: string;
  sha256: string;
  changelog: string;
  createdAt: string;
  isLatest: boolean;
  isPrerelease: boolean;
  isDeprecated: boolean;
  downloadsCount: number;
}

export interface ApkAppDTO {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  iconUrl: string;
  iconSvg: string;
  accentColor: string;
  repoUrl: string;
  latestVersion: string | null;
  totalDownloads: number;
  deprecatedVersions: string[];
  githubSync?: {
    enabled: boolean;
    owner?: string;
    repo?: string;
  };
  releases: ReleaseBuildDTO[];
}

export interface VersionGroup {
  version: string;
  createdAt: string;
  changelog: string;
  isLatest: boolean;
  isPrerelease: boolean;
  isDeprecated: boolean;
  releases: ReleaseBuildDTO[];
}

export interface DownloadedApkRecord {
  id: string;
  slug: string;
  appName: string;
  version: string;
  fileName: string;
  fileSizeLabel: string;
  localUri: string;
  downloadedAt: string;
  accentColor: string;
  iconUrl: string;
}
