import type { ApkAppDTO, ReleaseBuildDTO, VersionGroup } from "../types/apk";

export const DEFAULT_API_BASE_URL = "https://sse-stores.vercel.app";

export function normalizeBaseUrl(raw: string): string {
  const cleaned = (raw || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

export async function fetchApps(baseUrl: string): Promise<ApkAppDTO[]> {
  const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/apps`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data?.apps) ? data.apps : [];
}

export async function fetchAppBySlug(
  baseUrl: string,
  slug: string
): Promise<ApkAppDTO> {
  const res = await fetch(
    `${normalizeBaseUrl(baseUrl)}/api/apps/${encodeURIComponent(slug)}`,
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`Could not load app (HTTP ${res.status})`);
  const data = await res.json();
  if (!data?.app) throw new Error("App not found");
  return data.app;
}

export async function checkServerHealth(baseUrl: string): Promise<{
  ok: boolean;
  version?: string;
}> {
  const res = await fetch(`${normalizeBaseUrl(baseUrl)}/api/health`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { ok: true, version: data?.version };
}

export function buildDownloadUrl(
  baseUrl: string,
  slug: string,
  releaseId: string
): string {
  return `${normalizeBaseUrl(baseUrl)}/api/download?slug=${encodeURIComponent(slug)}&releaseId=${encodeURIComponent(releaseId)}`;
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
  releases: ReleaseBuildDTO[]
): VersionGroup[] {
  const map = new Map<string, VersionGroup>();
  for (const r of releases) {
    const key = r.version || "0.0.0";
    let g = map.get(key);
    if (!g) {
      g = {
        version: key,
        createdAt: r.createdAt,
        changelog: r.changelog || "",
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

export function formatShortDate(iso: string): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}
