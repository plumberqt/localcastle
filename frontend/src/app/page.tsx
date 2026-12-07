"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Flame, KeyRound, Plus, X } from "lucide-react";
import { AddCreatorModal } from "@/components/AddCreatorModal";
import { CreatorsDashboardView } from "@/components/CreatorsDashboardView";
import { CreatorsView } from "@/components/CreatorsView";
import { FilterBar } from "@/components/FilterBar";
import { ReelCard } from "@/components/ReelCard";
import { SavedVaultView } from "@/components/SavedVaultView";
import { ScriptModal } from "@/components/ScriptModal";
import { SettingsView } from "@/components/SettingsView";
import { ActiveTab, TopStatsBar } from "@/components/TopStatsBar";
import { VelocityModal } from "@/components/VelocityModal";
import { api } from "@/lib/api";
import {
  AppSettings,
  Creator,
  DashboardStats,
  MetricSnapshot,
  Reel,
  SavedScript,
  SavedVaultItem,
  ScriptLanguage,
  SyncStatus,
} from "@/lib/types";

interface ToastState {
  type: "success" | "error";
  text: string;
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("feed");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [vaultItems, setVaultItems] = useState<SavedVaultItem[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  // Filters
  const [selectedPostType, setSelectedPostType] = useState("all");
  const [selectedNiche, setSelectedNiche] = useState("all");
  const [selectedCreatorId, setSelectedCreatorId] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedSort, setSelectedSort] = useState("outlier_score");
  const [searchQuery, setSearchQuery] = useState("");

  // Loading & Modals
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [extractingReelId, setExtractingReelId] = useState<number | null>(null);
  const [scriptModalData, setScriptModalData] = useState<{
    reel: Reel;
    script: SavedScript;
  } | null>(null);

  const [velocityReel, setVelocityReel] = useState<Reel | null>(null);
  const [velocitySnaps, setVelocitySnaps] = useState<MetricSnapshot[]>([]);
  const [velocityLoading, setVelocityLoading] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const refreshCoreData = useCallback(async () => {
    try {
      const [statsRes, creatorsRes, syncRes, settingsRes] = await Promise.all([
        api.getStats(),
        api.listCreators(),
        api.getSyncStatus(),
        api.getSettings(),
      ]);
      setStats(statsRes);
      setCreators(creatorsRes);
      setSyncStatus(syncRes);
      setSettings(settingsRes);
    } catch (err) {
      console.error("Failed refreshing core data:", err);
    }
  }, []);

  const refreshReels = useCallback(async () => {
    try {
      const data = await api.listReels({
        niche: selectedNiche,
        creator_id: selectedCreatorId,
        post_type: selectedPostType,
        status: selectedStatus,
        sort: selectedSort,
        search: searchQuery,
      });
      setReels(data);
    } catch (err) {
      console.error("Failed loading reels:", err);
    } finally {
      setLoadingFeed(false);
    }
  }, [selectedNiche, selectedCreatorId, selectedPostType, selectedStatus, selectedSort, searchQuery]);

  const refreshVault = useCallback(async () => {
    try {
      const items = await api.getVault({});
      setVaultItems(items);
    } catch (err) {
      console.error("Failed loading vault:", err);
    }
  }, []);

  // Sync persisted Light / Dark theme with <html> class
  useEffect(() => {
    const saved = localStorage.getItem("sandcastle_theme");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
      document.documentElement.classList.toggle("dark", saved === "dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, []);

  const applyTheme = useCallback((next: "dark" | "light") => {
    setTheme(next);
    localStorage.setItem("sandcastle_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === "dark" ? "light" : "dark");
  }, [theme, applyTheme]);

  // Initial load
  useEffect(() => {
    refreshCoreData();
    refreshVault();
  }, [refreshCoreData, refreshVault]);

  // Reload reels when filters change
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshReels();
    }, 150);
    return () => clearTimeout(timer);
  }, [refreshReels]);

  // Poll sync progress while syncing
  useEffect(() => {
    if (!syncStatus?.is_syncing) return;
    const interval = setInterval(async () => {
      try {
        const nextStatus = await api.getSyncStatus();
        setSyncStatus(nextStatus);
        if (!nextStatus.is_syncing) {
          await Promise.all([refreshCoreData(), refreshReels(), refreshVault()]);
          showToast("success", nextStatus.status_message || "Sync completed.");
        }
      } catch {
        // ignore transient poll error
      }
    }, 1800);
    return () => clearInterval(interval);
  }, [syncStatus?.is_syncing, refreshCoreData, refreshReels, refreshVault, showToast]);

  // Poll Instagram login session while browser login is open
  useEffect(() => {
    if (!settings?.session?.login_in_progress) return;
    const interval = setInterval(async () => {
      try {
        const sessionRes = await api.getSessionStatus();
        setSettings((prev) => (prev ? { ...prev, session: sessionRes } : prev));
        if (!sessionRes.login_in_progress && sessionRes.connected) {
          showToast("success", "Burner Instagram session captured and saved locally!");
        }
      } catch {
        // ignore
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [settings?.session?.login_in_progress, showToast]);

  const handleSyncAll = async () => {
    try {
      await api.triggerSyncAll();
      const s = await api.getSyncStatus();
      setSyncStatus(s);
      showToast("success", "Sync started across all tracked creators.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not start sync.");
    }
  };

  const handleAddCreator = async (payload: {
    identifier: string;
    niche: string;
    posts_limit?: number | null;
    sync_immediately: boolean;
  }) => {
    const created = await api.addCreator(payload);
    await refreshCoreData();
    if (payload.sync_immediately) {
      const s = await api.getSyncStatus();
      setSyncStatus(s);
      showToast("success", `Added @${created.username} — scraping latest posts now.`);
    } else {
      showToast("success", `Added @${created.username} under ${created.niche}.`);
    }
  };

  const handleToggleBookmark = async (reelId: number) => {
    try {
      const updated = await api.toggleBookmark(reelId);
      setReels((prev) => prev.map((r) => (r.id === reelId ? updated : r)));
      if (scriptModalData?.reel.id === reelId) {
        setScriptModalData((prev) => (prev ? { ...prev, reel: updated } : null));
      }
      await Promise.all([refreshCoreData(), refreshVault()]);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to update bookmark.");
    }
  };

  const handleExtractScript = async (
    reel: Reel,
    force = false,
    language?: ScriptLanguage
  ) => {
    setExtractingReelId(reel.id);
    try {
      if (!force && reel.has_script) {
        const existing = await api.getScript(reel.id);
        setScriptModalData({ reel, script: existing });
        return;
      }
      const script = await api.extractScript(reel.id, force, language);
      setScriptModalData({ reel: { ...reel, has_script: true, hook_preview: script.hook_text }, script });
      await Promise.all([refreshCoreData(), refreshReels(), refreshVault()]);
      showToast("success", "Hook & full script extracted offline and saved permanently!");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Script extraction failed.");
    } finally {
      setExtractingReelId(null);
    }
  };

  const handleOpenVelocity = async (reel: Reel) => {
    setVelocityReel(reel);
    setVelocityLoading(true);
    try {
      const snaps = await api.getSnapshots(reel.id);
      setVelocitySnaps(snaps);
    } catch {
      setVelocitySnaps([]);
    } finally {
      setVelocityLoading(false);
    }
  };

  const handleSyncCreator = async (creatorId: number) => {
    try {
      const res = await api.syncCreatorNow(creatorId);
      const s = await api.getSyncStatus();
      setSyncStatus(s);
      showToast("success", `Syncing @${res.username}...`);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not sync creator.");
    }
  };

  const handleUpdateCreator = async (
    creatorId: number,
    payload: { niche?: string; posts_limit?: number | null }
  ) => {
    await api.updateCreator(creatorId, payload);
    await Promise.all([refreshCoreData(), refreshReels()]);
    showToast("success", "Creator settings updated.");
  };

  const handleDeleteCreator = async (creatorId: number) => {
    await api.deleteCreator(creatorId);
    await Promise.all([refreshCoreData(), refreshReels(), refreshVault()]);
    showToast("success", "Creator removed.");
  };

  const handleLaunchBurnerLogin = async () => {
    try {
      const res = await api.launchBurnerLogin();
      const nextSettings = await api.getSettings();
      setSettings(nextSettings);
      showToast("success", res.message);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed launching login window.");
    }
  };

  const handleCredentialsLogin = async (username: string, password: string) => {
    const res = await api.loginBurnerWithCredentials({ username, password });
    setSettings((prev) => (prev ? { ...prev, session: res.session } : prev));
    showToast(res.success ? "success" : "error", res.message);
    return { success: res.success, message: res.message };
  };

  const handleSaveSessionId = async (sessionid: string) => {
    const res = await api.saveBurnerSessionId({ sessionid, verify: true });
    setSettings((prev) => (prev ? { ...prev, session: res.session } : prev));
    showToast(res.success ? "success" : "error", res.message);
    return { success: res.success, message: res.message };
  };

  const handleCancelLogin = async () => {
    await api.cancelBurnerLogin();
    const nextSettings = await api.getSettings();
    setSettings(nextSettings);
    showToast("success", "Browser login cancelled.");
  };

  const handleClearSession = async () => {
    await api.clearBurnerSession();
    const nextSettings = await api.getSettings();
    setSettings(nextSettings);
    showToast("success", "Saved Instagram session cleared.");
  };

  const handleChangeWhisperModel = async (model: "base" | "small") => {
    const updated = await api.updateSettings({ whisper_model: model });
    setSettings(updated);
    showToast("success", `Switched local Whisper model to "${model}".`);
  };

  const handleChangeScriptLanguage = async (language: ScriptLanguage) => {
    const updated = await api.updateSettings({ script_language: language });
    setSettings(updated);
    showToast("success", `Script language set to "${language}".`);
  };

  const handleChangePostsLimit = async (count: number) => {
    const updated = await api.updateSettings({ posts_per_creator: count });
    setSettings(updated);
    showToast("success", `Default fetch limit set to ${count} posts per creator.`);
  };

  const niches = stats?.niches || [];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 transition-colors dark:bg-black dark:text-zinc-100">
      <TopStatsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        stats={stats}
        syncStatus={syncStatus}
        onSyncAll={handleSyncAll}
        onOpenAddCreator={() => setAddModalOpen(true)}
      />

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === "feed" && (
          <div className="space-y-5">
            <FilterBar
              niches={niches}
              creators={creators}
              selectedPostType={selectedPostType}
              onPostTypeChange={setSelectedPostType}
              selectedNiche={selectedNiche}
              onNicheChange={setSelectedNiche}
              selectedCreatorId={selectedCreatorId}
              onCreatorChange={setSelectedCreatorId}
              selectedStatus={selectedStatus}
              onStatusChange={setSelectedStatus}
              selectedSort={selectedSort}
              onSortChange={setSelectedSort}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              resultCount={reels.length}
            />

            {loadingFeed ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[440px] animate-pulse rounded-2xl border border-zinc-200 bg-white dark:border-white/10 dark:bg-zinc-950"
                  />
                ))}
              </div>
            ) : reels.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-white/15 dark:bg-zinc-950">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <Flame className="h-6 w-6" />
                </div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  {creators.length === 0
                    ? "Start your local Instagram Creator Radar"
                    : "No posts match your current filters"}
                </h2>
                <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {creators.length === 0
                    ? "Connect a burner Instagram session in Settings to bypass login walls, then add target creators in your niches to detect 2x+ viral outliers automatically."
                    : "Try clearing your search filter, switching niches, or clicking Sync All Now to fetch the latest posts."}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Target Creator</span>
                  </button>
                  {!settings?.session?.connected && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("settings")}
                      className="flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:hover:bg-white/10"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Connect Burner Instagram</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {reels.map((reel) => (
                  <ReelCard
                    key={reel.id}
                    reel={reel}
                    isExtracting={extractingReelId === reel.id}
                    onToggleBookmark={handleToggleBookmark}
                    onExtractScript={(r) => handleExtractScript(r, false)}
                    onOpenVelocity={handleOpenVelocity}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "dashboard" && (
          <CreatorsDashboardView
            creators={creators}
            niches={niches}
            onExtractScript={(reel) => handleExtractScript(reel, false)}
            extractingReelId={extractingReelId}
          />
        )}

        {activeTab === "vault" && (
          <SavedVaultView
            items={vaultItems}
            niches={niches}
            onToggleBookmark={handleToggleBookmark}
            onOpenScript={(reel, script) => setScriptModalData({ reel, script })}
            onExtractScript={(reel) => handleExtractScript(reel, false)}
            extractingReelId={extractingReelId}
          />
        )}

        {activeTab === "creators" && (
          <CreatorsView
            creators={creators}
            defaultPostsLimit={settings?.posts_per_creator ?? 12}
            isSyncing={Boolean(syncStatus?.is_syncing)}
            onOpenAdd={() => setAddModalOpen(true)}
            onSyncCreator={handleSyncCreator}
            onUpdateCreator={handleUpdateCreator}
            onDeleteCreator={handleDeleteCreator}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            syncStatus={syncStatus}
            theme={theme}
            onSetTheme={applyTheme}
            onLaunchBurnerLogin={handleLaunchBurnerLogin}
            onCredentialsLogin={handleCredentialsLogin}
            onSaveSessionId={handleSaveSessionId}
            onCancelLogin={handleCancelLogin}
            onClearSession={handleClearSession}
            onChangeWhisperModel={handleChangeWhisperModel}
            onChangeScriptLanguage={handleChangeScriptLanguage}
            onChangePostsLimit={handleChangePostsLimit}
          />
        )}
      </main>

      {/* Modals */}
      <AddCreatorModal
        open={addModalOpen}
        defaultPostsLimit={settings?.posts_per_creator ?? 12}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddCreator}
      />

      <ScriptModal
        reel={scriptModalData?.reel || null}
        script={scriptModalData?.script || null}
        defaultLanguage={settings?.script_language || "english"}
        isReextracting={Boolean(
          scriptModalData && extractingReelId === scriptModalData.reel.id
        )}
        onClose={() => setScriptModalData(null)}
        onReextract={(r, lang) => handleExtractScript(r, true, lang)}
        onToggleBookmark={handleToggleBookmark}
      />

      <VelocityModal
        reel={velocityReel}
        snapshots={velocitySnaps}
        loading={velocityLoading}
        onClose={() => setVelocityReel(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-xs font-medium text-zinc-950 shadow-2xl dark:border-white/20 dark:bg-zinc-950 dark:text-white">
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-zinc-950 dark:text-white" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
          )}
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-zinc-400 hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
