import type {
  ApkAppDTO,
  ApkUser,
  ReleaseBuildDTO,
  VersionGroup,
} from "../types/apk";

export const API_BASE_URL = "https://sse-stores.vercel.app";
export const APP_SCHEME = "sse.world.store";
export const STORE_APP_VERSION = "2.0.0";

function normalizeRelease(raw: any): ReleaseBuildDTO {
  return {
    id: String(raw?.id || ""),
    version: String(raw?.version || "1.0.0").replace(/^v/i, ""),
    platform: raw?.platform || "android",
    fileFormat: String(raw?.fileFormat || "apk").toLowerCase(),
    arch: String(raw?.arch || "universal"),
    edition: String(raw?.edition || "Standard"),
    fileName: String(raw?.fileName || "app.apk"),
    fileSize: String(raw?.fileSize || raw?.fileSizeLabel || "—"),
    sha256: typeof raw?.sha256 === "string" && raw.sha256.trim() ? raw.sha256.trim() : null,
    minOsVersion:
      typeof raw?.minOsVersion === "string" && raw.minOsVersion.trim()
        ? raw.minOsVersion.trim()
        : null,
    changelog: String(raw?.changelog || ""),
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    isLatest: Boolean(raw?.isLatest),
    isPrerelease: Boolean(raw?.isPrerelease),
    isDeprecated: Boolean(raw?.isDeprecated),
    deprecationReason: raw?.deprecationReason || null,
    downloadCount: Number(raw?.downloadCount ?? raw?.downloadsCount ?? 0),
    source: raw?.source === "github" ? "github" : "manual",
  };
}

function normalizeApp(raw: any): ApkAppDTO {
  const releases = Array.isArray(raw?.releases)
    ? raw.releases.map(normalizeRelease)
    : [];
  return {
    id: String(raw?.id || raw?.slug || ""),
    slug: String(raw?.slug || ""),
    name: String(raw?.name || "SSE App"),
    tagline: String(raw?.tagline || ""),
    description: String(raw?.description || ""),
    whatsNew: String(raw?.whatsNew || ""),
    packageName:
      typeof raw?.packageName === "string" && raw.packageName.trim()
        ? raw.packageName.trim()
        : null,
    minAndroidVersion:
      typeof raw?.minAndroidVersion === "string" && raw.minAndroidVersion.trim()
        ? raw.minAndroidVersion.trim()
        : null,
    developerName: String(raw?.developerName || "SSE World Labs"),
    contentRating: String(raw?.contentRating || "Everyone"),
    releasedAt:
      typeof raw?.releasedAt === "string" && raw.releasedAt.trim()
        ? raw.releasedAt.trim()
        : null,
    tags: Array.isArray(raw?.tags) ? raw.tags.map(String).filter(Boolean) : [],
    category: String(raw?.category || "SSE App"),
    icon:
      typeof raw?.icon === "string" && raw.icon.trim()
        ? raw.icon.trim()
        : typeof raw?.iconUrl === "string" && raw.iconUrl.trim()
          ? raw.iconUrl.trim()
          : null,
    iconSvg:
      typeof raw?.iconSvg === "string" && raw.iconSvg.trim()
        ? raw.iconSvg.trim()
        : null,
    accent:
      typeof raw?.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accent)
        ? raw.accent
        : typeof raw?.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)
          ? raw.accentColor
          : "#10b981",
    websiteUrl:
      typeof raw?.websiteUrl === "string" && raw.websiteUrl.trim()
        ? raw.websiteUrl.trim()
        : null,
    githubUrl:
      typeof raw?.githubUrl === "string" && raw.githubUrl.trim()
        ? raw.githubUrl.trim()
        : typeof raw?.repoUrl === "string" && raw.repoUrl.trim()
          ? raw.repoUrl.trim()
          : null,
    screenshots: Array.isArray(raw?.screenshots)
      ? raw.screenshots.map(String).filter(Boolean)
      : [],
    availablePlatforms: Array.isArray(raw?.availablePlatforms)
      ? raw.availablePlatforms
      : ["android"],
    releaseNotes:
      raw?.releaseNotes && typeof raw.releaseNotes === "object"
        ? raw.releaseNotes
        : {},
    deprecatedVersions: Array.isArray(raw?.deprecatedVersions)
      ? raw.deprecatedVersions.map(String)
      : [],
    featured: Boolean(raw?.featured),
    recommended: Boolean(raw?.recommended),
    totalDownloads: Number(raw?.totalDownloads || 0),
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: String(raw?.updatedAt || new Date().toISOString()),
    githubSync: raw?.githubSync || null,
    releases,
  };
}

export async function fetchApps(token?: string | null): Promise<ApkAppDTO[]> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/api/apps`, { headers });
  if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data?.apps) ? data.apps : [];
  return list.map(normalizeApp);
}

export async function fetchAppBySlug(
  slug: string,
  token?: string | null
): Promise<ApkAppDTO> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(
    `${API_BASE_URL}/api/apps/${encodeURIComponent(slug)}`,
    { headers }
  );
  if (!res.ok) throw new Error(`Could not load app (HTTP ${res.status})`);
  const data = await res.json();
  if (!data?.app) throw new Error("App not found");
  return normalizeApp(data.app);
}

export async function fetchCurrentUser(token: string): Promise<ApkUser | null> {
  const res = await fetch(`${API_BASE_URL}/api/me`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.authenticated || !data?.user) return null;
  return data.user as ApkUser;
}

export function buildMobileLoginUrl(): string {
  const redirect = `${APP_SCHEME}://auth`;
  return `${API_BASE_URL}/api/auth/login?mobile=1&redirect=${encodeURIComponent(redirect)}`;
}

export function buildDownloadUrl(slug: string, releaseId: string): string {
  return `${API_BASE_URL}/api/download?slug=${encodeURIComponent(slug)}&releaseId=${encodeURIComponent(releaseId)}`;
}

export function compareVersionsDesc(a: string, b: string): number {
  const cleanA = (a || "").replace(/^v/i, "").split("-")[0];
  const cleanB = (b || "").replace(/^v/i, "").split("-")[0];
  const partsA = cleanA.split(".").map((n) => parseInt(n, 10));
  const partsB = cleanB.split(".").map((n) => parseInt(n, 10));
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const na = Number.isFinite(partsA[i]) ? partsA[i] : 0;
    const nb = Number.isFinite(partsB[i]) ? partsB[i] : 0;
    if (nb !== na) return nb - na;
  }
  const aHasPre = (a || "").includes("-");
  const bHasPre = (b || "").includes("-");
  if (aHasPre !== bHasPre) return aHasPre ? 1 : -1;
  return (b || "").localeCompare(a || "");
}

export function isNewerVersion(candidate: string, current: string): boolean {
  if (!candidate || !current) return false;
  return compareVersionsDesc(candidate, current) < 0;
}

export function pickBestAndroidRelease(
  releases: ReleaseBuildDTO[]
): ReleaseBuildDTO | null {
  const active = releases.filter((r) => !r.isDeprecated);
  if (active.length === 0) return null;

  const androidApks = active.filter(
    (r) => r.platform === "android" && r.fileFormat === "apk"
  );
  const pool =
    androidApks.length > 0
      ? androidApks
      : active.filter((r) => r.platform === "android");
  const candidates = pool.length > 0 ? pool : active;

  return (
    [...candidates].sort((a, b) => {
      const aRank = a.isLatest && !a.isPrerelease ? 3 : !a.isPrerelease ? 2 : 1;
      const bRank = b.isLatest && !b.isPrerelease ? 3 : !b.isPrerelease ? 2 : 1;
      if (bRank !== aRank) return bRank - aRank;
      return compareVersionsDesc(a.version, b.version);
    })[0] || null
  );
}

export function groupReleasesByVersion(
  releases: ReleaseBuildDTO[],
  releaseNotes?: Record<string, string>
): VersionGroup[] {
  const map = new Map<string, VersionGroup>();
  for (const r of releases) {
    const key = r.version || "0.0.0";
    let g = map.get(key);
    if (!g) {
      g = {
        version: key,
        createdAt: r.createdAt,
        changelog: releaseNotes?.[key] || r.changelog || "",
        isLatest: Boolean(r.isLatest),
        isPrerelease: Boolean(r.isPrerelease),
        isDeprecated: Boolean(r.isDeprecated),
        releases: [],
      };
      map.set(key, g);
    }
    g.releases.push(r);
    if (r.isLatest) g.isLatest = true;
    if (r.isPrerelease) g.isPrerelease = true;
    if (r.isDeprecated) g.isDeprecated = true;
    if (!g.changelog && r.changelog) g.changelog = r.changelog;
    if (r.createdAt > g.createdAt) g.createdAt = r.createdAt;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
    const cmp = compareVersionsDesc(a.version, b.version);
    if (cmp !== 0) return cmp;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return "";
  return `${formatBytes(bps)}/s`;
}
