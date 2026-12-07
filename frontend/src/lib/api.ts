import {
  AppSettings,
  Creator,
  CreatorsAnalytics,
  DashboardStats,
  MetricSnapshot,
  Reel,
  SavedScript,
  SavedVaultItem,
  ScriptLanguage,
  SessionStatus,
  SyncStatus,
} from "./types";

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
  }
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "https:" : "http:";
    return `${protocol}//${window.location.hostname}:8000`;
  }
  return "http://127.0.0.1:8000";
}

export function getThumbnailUrl(localFilename: string | null, fallbackUrl?: string | null): string | null {
  if (localFilename) {
    return `${getApiBaseUrl()}/thumbnails/${encodeURIComponent(localFilename)}`;
  }
  return fallbackUrl || null;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStats: () => apiFetch<DashboardStats>("/api/stats"),

  listCreators: () => apiFetch<Creator[]>("/api/creators"),
  addCreator: (payload: {
    identifier: string;
    niche: string;
    posts_limit?: number | null;
    sync_immediately: boolean;
  }) => apiFetch<Creator>("/api/creators", { method: "POST", body: JSON.stringify(payload) }),
  updateCreator: (id: number, payload: { niche?: string; posts_limit?: number | null }) =>
    apiFetch<Creator>(`/api/creators/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteCreator: (id: number) =>
    apiFetch<{ deleted: boolean }>(`/api/creators/${id}`, { method: "DELETE" }),
  syncCreatorNow: (id: number) =>
    apiFetch<{ started: boolean; username: string }>(`/api/creators/${id}/sync`, {
      method: "POST",
    }),

  listReels: (params: {
    niche?: string;
    creator_id?: number | null;
    post_type?: string;
    status?: string;
    sort?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.niche && params.niche !== "all") qs.set("niche", params.niche);
    if (params.creator_id) qs.set("creator_id", String(params.creator_id));
    if (params.post_type && params.post_type !== "all") qs.set("post_type", params.post_type);
    if (params.status) qs.set("status", params.status);
    if (params.sort) qs.set("sort", params.sort);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<Reel[]>(`/api/reels${suffix}`);
  },
  getCreatorsAnalytics: (params: {
    days: number;
    post_type?: string;
    creator_id?: number | null;
    niche?: string;
    min_views?: number | null;
    min_likes?: number | null;
    min_comments?: number | null;
    status?: string;
    granularity?: string;
  }) => {
    const qs = new URLSearchParams();
    qs.set("days", String(params.days));
    if (params.post_type && params.post_type !== "all") qs.set("post_type", params.post_type);
    if (params.creator_id) qs.set("creator_id", String(params.creator_id));
    if (params.niche && params.niche !== "all") qs.set("niche", params.niche);
    if (params.min_views !== null && params.min_views !== undefined) {
      qs.set("min_views", String(params.min_views));
    }
    if (params.min_likes !== null && params.min_likes !== undefined) {
      qs.set("min_likes", String(params.min_likes));
    }
    if (params.min_comments !== null && params.min_comments !== undefined) {
      qs.set("min_comments", String(params.min_comments));
    }
    if (params.status && params.status !== "all") qs.set("status", params.status);
    if (params.granularity) qs.set("granularity", params.granularity);
    return apiFetch<CreatorsAnalytics>(`/api/creators-analytics?${qs.toString()}`);
  },
  toggleBookmark: (reelDbId: number) =>
    apiFetch<Reel>(`/api/reels/${reelDbId}/bookmark`, { method: "POST" }),
  getSnapshots: (reelDbId: number) =>
    apiFetch<MetricSnapshot[]>(`/api/reels/${reelDbId}/snapshots`),

  extractScript: (reelDbId: number, force = false, language?: ScriptLanguage) => {
    const qs = new URLSearchParams({ force: force ? "true" : "false" });
    if (language) qs.set("language", language);
    return apiFetch<SavedScript>(`/api/scripts/extract/${reelDbId}?${qs.toString()}`, {
      method: "POST",
    });
  },
  getScript: (reelDbId: number) => apiFetch<SavedScript>(`/api/scripts/${reelDbId}`),
  getVault: (params: { niche?: string; search?: string; only_with_scripts?: boolean }) => {
    const qs = new URLSearchParams();
    if (params.niche && params.niche !== "all") qs.set("niche", params.niche);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.only_with_scripts) qs.set("only_with_scripts", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<SavedVaultItem[]>(`/api/vault${suffix}`);
  },

  triggerSyncAll: () =>
    apiFetch<{ started: boolean; message: string }>("/api/sync/all", { method: "POST" }),
  getSyncStatus: () => apiFetch<SyncStatus>("/api/sync/status"),

  getSettings: () => apiFetch<AppSettings>("/api/settings"),
  updateSettings: (payload: {
    whisper_model?: "base" | "small";
    script_language?: ScriptLanguage;
    posts_per_creator?: number;
  }) => apiFetch<AppSettings>("/api/settings", { method: "PATCH", body: JSON.stringify(payload) }),
  getSessionStatus: () => apiFetch<SessionStatus>("/api/settings/session/status"),
  launchBurnerLogin: () =>
    apiFetch<{ started: boolean; message: string }>("/api/settings/session/login", {
      method: "POST",
    }),
  loginBurnerWithCredentials: (payload: { username: string; password: string }) =>
    apiFetch<{ success: boolean; message: string; session: SessionStatus }>(
      "/api/settings/session/credentials",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  saveBurnerSessionId: (payload: { sessionid: string; verify?: boolean }) =>
    apiFetch<{ success: boolean; verified: boolean; message: string; session: SessionStatus }>(
      "/api/settings/session/cookie",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  cancelBurnerLogin: () =>
    apiFetch<{ cancelled: boolean }>("/api/settings/session/cancel", { method: "POST" }),
  clearBurnerSession: () =>
    apiFetch<{ cleared: boolean }>("/api/settings/session", { method: "DELETE" }),
};
