"use client";

import React, { useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Film,
  Flame,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { getThumbnailUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Reel } from "@/lib/types";

interface SavedVaultViewProps {
  items: Reel[];
  niches: string[];
  onToggleBookmark: (reelId: number) => void;
  onOpenMedia: (reel: Reel) => void;
  onDeleteReel: (reelId: number) => void;
}

export function SavedVaultView({
  items,
  niches,
  onToggleBookmark,
  onOpenMedia,
  onDeleteReel,
}: SavedVaultViewProps) {
  const [search, setSearch] = useState("");
  const [nicheFilter, setNicheFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const filtered = items.filter((reel) => {
    if (nicheFilter !== "all" && reel.creator_niche !== nicheFilter) return false;
    if (typeFilter !== "all" && (reel.post_type || "REEL") !== typeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        reel.creator_username,
        reel.creator_niche,
        reel.caption || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Vault Header & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-zinc-950 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            Saved Vault — Bookmarked Reels, Posts &amp; Carousels
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Stored permanently in your local SQLite database (`data/sandcastle_local.db`)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved posts..."
              className="w-52 rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-9 pr-3 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/40"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none dark:border-white/10 dark:bg-black dark:text-zinc-200"
          >
            <option value="all">All Formats</option>
            <option value="REEL">Reels</option>
            <option value="POST">Static Posts</option>
            <option value="CAROUSEL">Carousels</option>
          </select>

          <select
            value={nicheFilter}
            onChange={(e) => setNicheFilter(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none dark:border-white/10 dark:bg-black dark:text-zinc-200"
          >
            <option value="all">All Niches</option>
            {niches.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-white/15 dark:bg-zinc-950">
          <Bookmark className="mx-auto mb-3 h-8 w-8 text-zinc-400 dark:text-zinc-600" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-200">
            Your Saved Vault is empty
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
            Click the Bookmark icon on any Reel, Static Post, or Carousel to keep it permanently in your Saved Vault.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((reel) => {
            const thumbSrc = getThumbnailUrl(reel.local_thumbnail, reel.thumbnail_url);
            const postType = (reel.post_type || "REEL").toUpperCase();
            return (
              <div
                key={reel.id}
                className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs transition hover:border-zinc-400 dark:border-white/10 dark:bg-zinc-950 dark:hover:border-white/25"
              >
                <button
                  type="button"
                  onClick={() => onOpenMedia(reel)}
                  className="relative flex h-44 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black"
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={reel.creator_username}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Flame className="h-6 w-6 text-zinc-600" />
                  )}
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                    {reel.outlier_score.toFixed(1)}x
                  </span>
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-zinc-950 dark:text-white">
                          @{reel.creator_username}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-800 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                          {postType === "CAROUSEL" ? (
                            <Layers className="h-2.5 w-2.5" />
                          ) : postType === "POST" ? (
                            <ImageIcon className="h-2.5 w-2.5" />
                          ) : (
                            <Film className="h-2.5 w-2.5" />
                          )}
                          {postType === "POST" ? "STATIC" : postType}
                        </span>
                        <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-white dark:text-zinc-950">
                          {reel.creator_niche}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(reel.id)}
                        className="rounded-lg p-1.5 text-zinc-950 hover:bg-zinc-100 dark:text-white dark:hover:bg-white/10"
                        title="Remove bookmark"
                      >
                        <Bookmark className="h-4 w-4 fill-zinc-950 dark:fill-white" />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-3 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-300">
                      <span>{formatCompactNumber(reel.views)} views</span>
                      <span>{formatCompactNumber(reel.likes)} likes</span>
                      <span>{formatCompactNumber(reel.comments)} cmts</span>
                    </div>

                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {reel.caption || "No caption captured."}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
                    <span className="text-[11px] text-zinc-500">
                      Posted {formatRelativeTime(reel.posted_at || reel.created_at)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenMedia(reel)}
                        className="flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                      >
                        {postType === "REEL" ? (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            <span>Play</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="h-3 w-3" />
                            <span>View Full</span>
                          </>
                        )}
                      </button>
                      <a
                        href={reel.reel_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-1.5 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
                        title="Open on Instagram"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onDeleteReel(reel.id)}
                        className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                        title="Delete post"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
