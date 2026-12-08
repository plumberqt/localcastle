import {
  AppSettings,
  ArchivedCreatorData,
  Creator,
  CreatorsAnalytics,
  DashboardStats,
  MetricSnapshot,
  Reel,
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

export function getVideoStreamUrl(reelDbId: number, slideIndex?: number): string {
  const base = `${getApiBaseUrl()}/api/reels/${reelDbId}/video`;
  if (slideIndex !== undefined && slideIndex !== null) {
    return `${base}?slide=${slideIndex}`;
  }
  return base;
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
  listArchivedCreators: () => apiFetch<ArchivedCreatorData[]>("/api/creators/archived"),
  deleteArchivedCreatorData: (username: string) =>
    apiFetch<{ deleted: boolean; username: string; posts_deleted: number }>(
      `/api/creators/archived/${encodeURIComponent(username)}`,
      { method: "DELETE" }
    ),
  addCreator: (payload: {
    identifier: string;
    niche: string;
    posts_limit?: number | null;
    sync_immediately: boolean;
  }) => apiFetch<Creator>("/api/creators", { method: "POST", body: JSON.stringify(payload) }),
  updateCreator: (id: number, payload: { niche?: string; posts_limit?: number | null }) =>
    apiFetch<Creator>(`/api/creators/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteCreator: (id: number, deleteData = false) =>
    apiFetch<{ deleted: boolean; data_deleted: boolean }>(
      `/api/creators/${id}?delete_data=${deleteData ? "true" : "false"}`,
      { method: "DELETE" }
    ),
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
  getVault: (params: { niche?: string; post_type?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params.niche && params.niche !== "all") qs.set("niche", params.niche);
    if (params.post_type && params.post_type !== "all") qs.set("post_type", params.post_type);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<Reel[]>(`/api/vault${suffix}`);
  },
  toggleBookmark: (reelDbId: number) =>
    apiFetch<Reel>(`/api/reels/${reelDbId}/bookmark`, { method: "POST" }),
  deleteReel: (reelDbId: number) =>
    apiFetch<{ deleted: boolean }>(`/api/reels/${reelDbId}`, { method: "DELETE" }),
  getSnapshots: (reelDbId: number) =>
    apiFetch<MetricSnapshot[]>(`/api/reels/${reelDbId}/snapshots`),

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

  triggerSyncAll: () =>
    apiFetch<{ started: boolean; message: string }>("/api/sync/all", { method: "POST" }),
  getSyncStatus: () => apiFetch<SyncStatus>("/api/sync/status"),

  getSettings: () => apiFetch<AppSettings>("/api/settings"),
  updateSettings: (payload: { posts_per_creator?: number }) =>
    apiFetch<AppSettings>("/api/settings", { method: "PATCH", body: JSON.stringify(payload) }),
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
