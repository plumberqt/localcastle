"use client";

import React, { useState } from "react";
import {
  Check,
  Edit3,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { getThumbnailUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Creator } from "@/lib/types";

interface CreatorsViewProps {
  creators: Creator[];
  defaultPostsLimit?: number;
  isSyncing: boolean;
  onOpenAdd: () => void;
  onSyncCreator: (id: number) => void;
  onUpdateCreator: (
    id: number,
    payload: { niche?: string; posts_limit?: number | null }
  ) => Promise<void>;
  onDeleteCreator: (id: number) => Promise<void>;
}

export function CreatorsView({
  creators,
  defaultPostsLimit = 12,
  isSyncing,
  onOpenAdd,
  onSyncCreator,
  onUpdateCreator,
  onDeleteCreator,
}: CreatorsViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nicheDraft, setNicheDraft] = useState("");
  const [limitEditingId, setLimitEditingId] = useState<number | null>(null);
  const [limitDraft, setLimitDraft] = useState("");

  const startEdit = (c: Creator) => {
    setEditingId(c.id);
    setNicheDraft(c.niche);
  };

  const saveEdit = async (id: number) => {
    if (nicheDraft.trim()) {
      await onUpdateCreator(id, { niche: nicheDraft.trim() });
    }
    setEditingId(null);
  };

  const startLimitEdit = (c: Creator) => {
    setLimitEditingId(c.id);
    setLimitDraft(c.posts_limit ? String(c.posts_limit) : "");
  };

  const saveLimitEdit = async (id: number) => {
    const val = limitDraft.trim() ? Math.max(1, Math.min(200, Number(limitDraft.trim()))) : null;
    await onUpdateCreator(id, { posts_limit: Number.isNaN(val as number) ? null : val });
    setLimitEditingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-zinc-950">
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            Tracked Instagram Creators
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Outlier multipliers are calculated relative to each creator&apos;s median Reel views.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAdd}
          className="flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Creator</span>
        </button>
      </div>

      {creators.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-white/15 dark:bg-zinc-950">
          <Users className="mx-auto mb-3 h-8 w-8 text-zinc-400 dark:text-zinc-600" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-200">
            No creators tracked yet
          </h3>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Add your first Instagram creator and niche tag to start detecting viral Reels.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {creators.map((c) => {
            const avatar = getThumbnailUrl(c.avatar_local);
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-zinc-950"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={c.username}
                        className="h-11 w-11 shrink-0 rounded-full border border-zinc-200 object-cover dark:border-white/15"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-sm font-bold text-zinc-800 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-200">
                        {c.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-zinc-950 dark:text-white">
                          @{c.username}
                        </span>
                        <a
                          href={c.profile_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                      {c.display_name && (
                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                          {c.display_name}
                        </p>
                      )}
                    </div>
                  </div>

                  {editingId === c.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={nicheDraft}
                        onChange={(e) => setNicheDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveEdit(c.id)}
                        className="w-24 rounded-lg border border-zinc-900 bg-zinc-50 px-2 py-1 text-xs text-zinc-950 outline-none dark:border-white/40 dark:bg-black dark:text-white"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => saveEdit(c.id)}
                        className="rounded-lg bg-zinc-950 p-1 text-white dark:bg-white dark:text-zinc-950"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      title="Edit niche tag"
                      className="flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-200 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20"
                    >
                      <span>{c.niche}</span>
                      <Edit3 className="h-3 w-3 opacity-70" />
                    </button>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-center dark:border-white/10 dark:bg-black">
                  <div>
                    <p className="text-[10px] text-zinc-500">Median Views</p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-950 dark:text-white">
                      {formatCompactNumber(c.median_views)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Saved Posts</p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-800 dark:text-zinc-200">
                      {c.reel_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Viral (2x+)</p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-950 dark:text-white">
                      {c.viral_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Fetch Limit</p>
                    {limitEditingId === c.id ? (
                      <div className="mt-0.5 flex items-center justify-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={limitDraft}
                          onChange={(e) => setLimitDraft(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && saveLimitEdit(c.id)}
                          placeholder={String(defaultPostsLimit)}
                          className="w-12 rounded border border-zinc-900 bg-white px-1 py-0.5 text-center font-mono-tabular text-[11px] text-zinc-950 outline-none dark:border-white/40 dark:bg-zinc-950 dark:text-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => saveLimitEdit(c.id)}
                          className="rounded bg-zinc-950 p-0.5 text-white dark:bg-white dark:text-zinc-950"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startLimitEdit(c)}
                        title="Click to set how many posts to extract for this creator"
                        className="mt-0.5 inline-flex items-center gap-1 font-mono-tabular text-xs font-bold text-zinc-800 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white"
                      >
                        <span>{c.posts_limit || defaultPostsLimit}</span>
                        <Edit3 className="h-2.5 w-2.5 opacity-60" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-white/10">
                  <span className="text-[11px] text-zinc-500">
                    Synced {formatRelativeTime(c.last_synced_at)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSyncCreator(c.id)}
                      disabled={isSyncing}
                      className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/10"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                      <span>Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCreator(c.id)}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
                      title="Delete creator and their Reels"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
