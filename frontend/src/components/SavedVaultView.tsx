"use client";

import React, { useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Search,
  Sparkles,
} from "lucide-react";
import { getThumbnailUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Reel, SavedScript, SavedVaultItem } from "@/lib/types";

interface SavedVaultViewProps {
  items: SavedVaultItem[];
  niches: string[];
  onToggleBookmark: (reelId: number) => void;
  onOpenScript: (reel: Reel, script: SavedScript) => void;
  onExtractScript: (reel: Reel) => void;
  extractingReelId: number | null;
}

export function SavedVaultView({
  items,
  niches,
  onToggleBookmark,
  onOpenScript,
  onExtractScript,
  extractingReelId,
}: SavedVaultViewProps) {
  const [search, setSearch] = useState("");
  const [nicheFilter, setNicheFilter] = useState("all");
  const [onlyScripts, setOnlyScripts] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const filtered = items.filter((item) => {
    if (nicheFilter !== "all" && item.reel.creator_niche !== nicheFilter) return false;
    if (onlyScripts && !item.script) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = [
        item.reel.creator_username,
        item.reel.creator_niche,
        item.reel.caption || "",
        item.script?.hook_text || "",
        item.script?.full_transcript || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleCopyScript = async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* Vault Header & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-zinc-950 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            Saved Vault — Permanent Scripts &amp; Bookmarked Reels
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
              placeholder="Search hooks & scripts..."
              className="w-52 rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-9 pr-3 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/40"
            />
          </div>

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

          <button
            type="button"
            onClick={() => setOnlyScripts((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              onlyScripts
                ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            Scripts Only
          </button>
        </div>
      </div>

      {/* Vault List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-white/15 dark:bg-zinc-950">
          <Bookmark className="mx-auto mb-3 h-8 w-8 text-zinc-400 dark:text-zinc-600" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-200">
            Your Saved Vault is empty
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
            Bookmark any Reel on the Radar Feed or click &ldquo;Extract Hook &amp; Script&rdquo; to
            permanently archive viral hooks and full transcripts here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map(({ reel, script }) => {
            const thumbSrc = getThumbnailUrl(reel.local_thumbnail, reel.thumbnail_url);
            const extracting = extractingReelId === reel.id;
            return (
              <div
                key={reel.id}
                className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs transition hover:border-zinc-400 dark:border-white/10 dark:bg-zinc-950 dark:hover:border-white/25"
              >
                <div className="relative h-40 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-200 dark:bg-zinc-900">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={reel.creator_username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Flame className="h-6 w-6 text-zinc-400 dark:text-zinc-700" />
                    </div>
                  )}
                  <div className="absolute left-1.5 top-1.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                    {reel.outlier_score.toFixed(1)}x
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-950 dark:text-white">
                          @{reel.creator_username}
                        </span>
                        <span className="rounded-md border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-800 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                          {reel.creator_niche}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
                          {formatCompactNumber(reel.views)} views
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(reel.id)}
                        className={`rounded-lg p-1.5 transition ${
                          reel.is_bookmarked
                            ? "text-zinc-950 hover:bg-zinc-100 dark:text-white dark:hover:bg-white/10"
                            : "text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                        }`}
                        title={reel.is_bookmarked ? "Remove bookmark" : "Bookmark Reel"}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${reel.is_bookmarked ? "fill-zinc-950 dark:fill-white" : ""}`}
                        />
                      </button>
                    </div>

                    {script ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="rounded-lg border border-zinc-300 bg-zinc-100 px-2.5 py-2 dark:border-white/20 dark:bg-white/[0.06]">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                            Viral Hook
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs font-medium text-zinc-950 dark:text-white">
                            &ldquo;{script.hook_text}&rdquo;
                          </p>
                        </div>
                        <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                          {script.full_transcript}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 line-clamp-3 text-xs text-zinc-600 dark:text-zinc-400">
                        {reel.caption || "Bookmarked Reel (no script extracted yet)."}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
                    <span className="text-[11px] text-zinc-500">
                      {script
                        ? `Extracted ${formatRelativeTime(script.created_at)}`
                        : `Saved ${formatRelativeTime(reel.created_at)}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={reel.reel_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-1.5 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
                        title="Open on Instagram"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      {script ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopyScript(reel.id, script.full_transcript)}
                            className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/10"
                          >
                            {copiedId === reel.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedId === reel.id ? "Copied" : "Copy Script"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenScript(reel, script)}
                            className="flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Open</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onExtractScript(reel)}
                          disabled={extracting}
                          className="flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{extracting ? "Extracting..." : "Extract Script"}</span>
                        </button>
                      )}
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
