export type PlatformId = "android" | "windows" | "macos" | "linux" | "ios" | "other";

export interface ApkUser {
  sub: string;
  name: string;
  username: string | null;
  email: string;
  image: string | null;
  discordId: string | null;
  sseRole: string;
  sseRoles: string[];
  ssePermissions: string[];
  isAdmin: boolean;
}

export interface ReleaseBuildDTO {
  id: string;
  version: string;
  platform: PlatformId;
  fileFormat: string;
  arch: string;
  edition: string;
  fileName: string;
  fileSize: string;
  sha256: string | null;
  minOsVersion: string | null;
  changelog: string;
  createdAt: string;
  isLatest: boolean;
  isPrerelease: boolean;
  isDeprecated: boolean;
  deprecationReason?: string | null;
  downloadCount: number;
  source?: "github" | "manual";
}

export interface ApkAppDTO {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  whatsNew: string;
  packageName: string | null;
  minAndroidVersion: string | null;
  developerName: string;
  contentRating: string;
  releasedAt: string | null;
  tags: string[];
  category: string;
  icon: string | null;
  iconSvg: string | null;
  accent: string;
  websiteUrl: string | null;
  githubUrl: string | null;
  screenshots: string[];
  availablePlatforms: PlatformId[];
  releaseNotes: Record<string, string>;
  deprecatedVersions: string[];
  featured: boolean;
  recommended: boolean;
  totalDownloads: number;
  createdAt: string;
  updatedAt: string;
  githubSync?: {
    enabled: boolean;
    repo?: string;
  } | null;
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
  fileSize: string;
  localUri: string;
  downloadedAt: string;
  accent: string;
  icon: string | null;
  iconSvg: string | null;
  sha256: string | null;
}

export interface InstalledAppRecord {
  slug: string;
  appName: string;
  packageName: string | null;
  installedVersion: string;
  installedReleaseId: string;
  installedAt: string;
  accent: string;
  icon: string | null;
  iconSvg: string | null;
}

export type DownloadStage = "connecting" | "downloading" | "installing";

export interface ActiveDownloadState {
  appSlug: string;
  appName: string;
  releaseId: string;
  version: string;
  fileName: string;
  progress: number; // 0..1
  bytesWritten: number;
  totalBytes: number;
  speedBps: number;
  stage: DownloadStage;
}

export interface PendingUpdateItem {
  app: ApkAppDTO;
  installed: InstalledAppRecord;
  latestRelease: ReleaseBuildDTO;
}
