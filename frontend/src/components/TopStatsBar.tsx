"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Bookmark,
  Check,
  Copy,
  Flame,
  Moon,
  Plus,
  Radio,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Users,
  Video,
  Wifi,
} from "lucide-react";
import { DashboardStats, SyncStatus } from "@/lib/types";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";

export type ActiveTab = "feed" | "dashboard" | "vault" | "creators" | "settings";

interface TopStatsBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  stats: DashboardStats | null;
  syncStatus: SyncStatus | null;
  onSyncAll: () => void;
  onOpenAddCreator: () => void;
}

export function TopStatsBar({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  stats,
  syncStatus,
  onSyncAll,
  onOpenAddCreator,
}: TopStatsBarProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const isSyncing = Boolean(syncStatus?.is_syncing);

  const networkUrl = stats?.frontend_network_url || "http://localhost:3000";

  const handleCopyLanUrl = async () => {
    try {
      await navigator.clipboard.writeText(networkUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  const progressPct =
    syncStatus && syncStatus.total_creators > 0
      ? Math.round((syncStatus.completed_creators / syncStatus.total_creators) * 100)
      : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-xl dark:border-white/10 dark:bg-black/90">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* Top Nav Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-900 bg-zinc-950 text-white dark:border-white/25 dark:bg-white dark:text-zinc-950">
              <Flame className="h-5 w-5" strokeWidth={2} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                  Sandcastle
                </span>
                <span className="rounded-md border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-zinc-900 dark:border-white/15 dark:bg-white/10 dark:text-white">
                  Local
                </span>
              </div>
              <p className="hidden text-xs text-zinc-500 dark:text-zinc-400 sm:block">
                Offline Creator Radar &amp; Viral Hook Intelligence
              </p>
            </div>
          </div>

          {/* Center Navigation Tabs */}
          <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-white/10 dark:bg-zinc-950 lg:order-2 lg:w-auto">
            <button
              type="button"
              onClick={() => onTabChange("feed")}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "feed"
                  ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              Radar Feed
            </button>
            <button
              type="button"
              onClick={() => onTabChange("dashboard")}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "dashboard"
                  ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Creators Dashboard
            </button>
            <button
              type="button"
              onClick={() => onTabChange("vault")}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "vault"
                  ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved Vault
              {stats && (stats.bookmarked_reels > 0 || stats.saved_scripts > 0) && (
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono-tabular text-[10px] ${
                    activeTab === "vault"
                      ? "bg-white/20 text-white dark:bg-zinc-900 dark:text-white"
                      : "bg-zinc-200 text-zinc-800 dark:bg-white/15 dark:text-zinc-200"
                  }`}
                >
                  {Math.max(stats.bookmarked_reels, stats.saved_scripts)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onTabChange("creators")}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "creators"
                  ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Creators
            </button>
            <button
              type="button"
              onClick={() => onTabChange("settings")}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "settings"
                  ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
          </nav>

          {/* Right Actions */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            {/* Local Wi-Fi URL pill */}
            <button
              type="button"
              onClick={handleCopyLanUrl}
              title="Open this URL on your phone over the same Wi-Fi"
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-700 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-white/30 dark:hover:text-white xl:flex"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span className="font-mono-tabular text-[11px]">{networkUrl}</span>
              {copiedUrl ? (
                <Check className="h-3 w-3" />
              ) : (
                <Copy className="h-3 w-3 opacity-60" />
              )}
            </button>

            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle light and dark theme"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-white/30 dark:hover:bg-zinc-900"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onSyncAll}
              disabled={isSyncing}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                isSyncing
                  ? "cursor-not-allowed border-zinc-400 bg-zinc-200 text-zinc-800 dark:border-white/30 dark:bg-white/15 dark:text-white"
                  : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 hover:bg-zinc-100 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-white/30 dark:hover:bg-zinc-900"
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isSyncing ? "Syncing..." : "Sync All Now"}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAddCreator}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.98] dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Add Creator</span>
            </button>
          </div>
        </div>

        {/* KPI Stats Strip */}
        <div className="grid grid-cols-2 gap-2.5 pb-3.5 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-950">
            <div>
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Tracked Creators
              </p>
              <p className="mt-0.5 font-mono-tabular text-lg font-bold text-zinc-950 dark:text-white">
                {stats ? formatCompactNumber(stats.total_creators) : "—"}
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-300">
              <Users className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-950">
            <div>
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Posts Monitored
              </p>
              <p className="mt-0.5 font-mono-tabular text-lg font-bold text-zinc-950 dark:text-white">
                {stats ? formatCompactNumber(stats.total_reels) : "—"}
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-300">
              <Video className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-zinc-900 bg-zinc-950 px-3.5 py-2.5 text-white dark:border-white/30 dark:bg-white dark:text-zinc-950">
            <div>
              <p className="text-[11px] font-medium text-zinc-300 dark:text-zinc-600">
                Viral Outliers (2x+)
              </p>
              <p className="mt-0.5 font-mono-tabular text-lg font-bold">
                {stats ? formatCompactNumber(stats.viral_outliers) : "—"}
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 dark:bg-zinc-950/10">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-950">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Last Sync
              </p>
              <p className="mt-0.5 truncate font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {stats ? formatRelativeTime(stats.last_sync_at) : "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyLanUrl}
              title={`Local URL: ${networkUrl}`}
              className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 px-2 py-1 font-mono-tabular text-[10px] text-zinc-700 hover:text-zinc-950 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:text-white xl:hidden"
            >
              <Wifi className="h-3 w-3" />
              {stats?.local_ip || "LAN"}
            </button>
          </div>
        </div>

        {/* Live Sync Progress Banner */}
        {isSyncing && syncStatus && (
          <div className="mb-3 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 dark:border-white/20 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-zinc-900 dark:text-white">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-zinc-950 dark:bg-white" />
                <span>{syncStatus.status_message}</span>
              </div>
              <div className="font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-300">
                {syncStatus.completed_creators}/{syncStatus.total_creators} creators ·{" "}
                {syncStatus.reels_updated} posts updated
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-300 dark:bg-white/15">
              <div
                className="h-full rounded-full bg-zinc-950 transition-all duration-500 dark:bg-white"
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
