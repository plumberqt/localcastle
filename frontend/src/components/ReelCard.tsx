"use client";

import React from "react";
import {
  Activity,
  Bookmark,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getThumbnailUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Reel } from "@/lib/types";

interface ReelCardProps {
  reel: Reel;
  isExtracting: boolean;
  onToggleBookmark: (reelId: number) => void;
  onExtractScript: (reel: Reel) => void;
  onOpenVelocity: (reel: Reel) => void;
}

export function ReelCard({
  reel,
  isExtracting,
  onToggleBookmark,
  onExtractScript,
  onOpenVelocity,
}: ReelCardProps) {
  const thumbSrc = getThumbnailUrl(reel.local_thumbnail, reel.thumbnail_url);
  const isViral = reel.outlier_score >= 2.0;
  const isTrending = !isViral && reel.outlier_score >= 1.5;
  const postType = (reel.post_type || "REEL").toUpperCase();
  const isStaticPost = postType === "POST";

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:-translate-y-0.5 dark:bg-zinc-950 ${
        isViral
          ? "border-zinc-950 shadow-sm dark:border-white/45"
          : isTrending
          ? "border-zinc-400 dark:border-white/25"
          : "border-zinc-200 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/25"
      }`}
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-zinc-200 dark:bg-zinc-900">
        {thumbSrc ? (
          <img
            src={thumbSrc}
            alt={`Reel by @${reel.creator_username}`}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-100 p-4 text-center dark:bg-zinc-900">
            <Flame className="mb-2 h-8 w-8 text-zinc-400 dark:text-zinc-700" />
            <span className="text-xs font-medium text-zinc-500">
              Thumbnail unavailable
            </span>
          </div>
        )}

        {/* Scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/50" />

        {/* Top Row Badges */}
        <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
          {isViral ? (
            <div className="viral-glow flex items-center gap-1.5 rounded-full border border-white/40 bg-white px-2.5 py-1 text-[11px] font-extrabold text-zinc-950">
              <Flame className="h-3.5 w-3.5 fill-zinc-950" />
              <span className="font-mono-tabular">{reel.outlier_score.toFixed(1)}x</span>
              <span>VIRAL</span>
            </div>
          ) : isTrending ? (
            <div className="trending-glow flex items-center gap-1 rounded-full border border-white/30 bg-zinc-200 px-2.5 py-1 text-[11px] font-bold text-zinc-950">
              <TrendingUp className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">{reel.outlier_score.toFixed(1)}x</span>
              <span>TRENDING</span>
            </div>
          ) : (
            <div className="rounded-full border border-white/20 bg-black/70 px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-zinc-100 backdrop-blur-md">
              {reel.outlier_score.toFixed(1)}x avg
            </div>
          )}

          {/* Bookmark Toggle */}
          <button
            type="button"
            onClick={() => onToggleBookmark(reel.id)}
            title={reel.is_bookmarked ? "Saved permanently in Vault" : "Bookmark / Save Permanently"}
            className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition active:scale-90 ${
              reel.is_bookmarked
                ? "border-white bg-white text-zinc-950"
                : "border-white/25 bg-black/60 text-white hover:border-white/50"
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${reel.is_bookmarked ? "fill-zinc-950 text-zinc-950" : ""}`}
            />
          </button>
        </div>

        {/* Bottom Creator & Type & Niche Overlay */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex max-w-full items-center truncate rounded-md border border-white/20 bg-black/75 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-md">
              @{reel.creator_username}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white backdrop-blur-md">
              {postType === "CAROUSEL" ? (
                <Layers className="h-2.5 w-2.5" />
              ) : postType === "POST" ? (
                <ImageIcon className="h-2.5 w-2.5" />
              ) : (
                <Film className="h-2.5 w-2.5" />
              )}
              {postType === "POST" ? "STATIC" : postType}
            </span>
            <span className="rounded-md border border-white/20 bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-950 backdrop-blur-md">
              {reel.creator_niche}
            </span>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          {/* Metrics Grid */}
          <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-2 text-center dark:border-white/10 dark:bg-black">
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-500">
                <Eye className="h-3 w-3" />
                <span>Views</span>
              </div>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-950 dark:text-white">
                {formatCompactNumber(reel.views)}
              </p>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-500">
                <Heart className="h-3 w-3" />
                <span>Likes</span>
              </div>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-800 dark:text-zinc-200">
                {formatCompactNumber(reel.likes)}
              </p>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-500">
                <MessageCircle className="h-3 w-3" />
                <span>Cmts</span>
              </div>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-800 dark:text-zinc-200">
                {formatCompactNumber(reel.comments)}
              </p>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Eng %</div>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold text-zinc-950 dark:text-white">
                {reel.engagement_rate.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Extracted Hook Preview */}
          {reel.hook_preview ? (
            <div className="mt-2.5 rounded-lg border border-zinc-300 bg-zinc-100 px-2.5 py-2 dark:border-white/20 dark:bg-white/[0.06]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                Extracted Viral Hook
              </p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-900 dark:text-zinc-100">
                &ldquo;{reel.hook_preview}&rdquo;
              </p>
            </div>
          ) : (
            <p className="mt-2.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {reel.caption || "No caption captured for this post."}
            </p>
          )}
        </div>

        {/* Footer Meta + Actions */}
        <div className="mt-3 space-y-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>
              Posted {formatRelativeTime(reel.posted_at || reel.created_at)}
            </span>
            <button
              type="button"
              onClick={() => onOpenVelocity(reel)}
              className="flex items-center gap-1 text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
              title="View historical metric snapshots & velocity"
            >
              <Activity className="h-3 w-3" />
              <span>Velocity</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={reel.reel_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/30 dark:hover:bg-white/10"
              title="Open on Instagram"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open</span>
            </a>

            <button
              type="button"
              onClick={() => onExtractScript(reel)}
              disabled={isExtracting || isStaticPost}
              title={
                isStaticPost
                  ? "Static image posts do not have spoken audio"
                  : "Extract spoken hook & script locally"
              }
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-[0.98] ${
                isStaticPost
                  ? "cursor-not-allowed border border-zinc-200 bg-zinc-100 text-zinc-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-500"
                  : isExtracting
                  ? "cursor-wait border border-zinc-400 bg-zinc-200 text-zinc-900 dark:border-white/30 dark:bg-white/15 dark:text-white"
                  : reel.has_script
                  ? "border border-zinc-900 bg-zinc-100 text-zinc-950 hover:bg-zinc-200 dark:border-white/40 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                  : "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              }`}
            >
              {isStaticPost ? (
                <>
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Static Image</span>
                </>
              ) : isExtracting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Transcribing...</span>
                </>
              ) : reel.has_script ? (
                <>
                  <FileText className="h-3.5 w-3.5" />
                  <span>View Hook &amp; Script</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Extract Hook &amp; Script</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
