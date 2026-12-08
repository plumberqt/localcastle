"use client";

import React, { useState } from "react";
import {
  Activity,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Film,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageCircle,
  Play,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { getThumbnailUrl, getVideoStreamUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Reel } from "@/lib/types";

interface ReelCardProps {
  reel: Reel;
  onToggleBookmark: (reelId: number) => void;
  onOpenMedia: (reel: Reel) => void;
  onOpenVelocity: (reel: Reel) => void;
  onDeleteReel: (reelId: number) => void;
}

export function ReelCard({
  reel,
  onToggleBookmark,
  onOpenMedia,
  onOpenVelocity,
  onDeleteReel,
}: ReelCardProps) {
  const [inlinePlaying, setInlinePlaying] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const postType = (reel.post_type || "REEL").toUpperCase();
  const isViral = reel.outlier_score >= 2.0;
  const isTrending = !isViral && reel.outlier_score >= 1.5;

  const slides =
    reel.media_items && reel.media_items.length > 0
      ? reel.media_items
      : [
          {
            type: postType === "REEL" ? "video" : "image",
            local_file: reel.local_thumbnail,
            remote_url: reel.video_url || reel.thumbnail_url,
          },
        ];

  const activeSlide = slides[Math.min(slideIdx, slides.length - 1)];
  const isVideoSlide = postType === "REEL" || activeSlide.type === "video";

  const thumbSrc = getThumbnailUrl(
    activeSlide.local_file || reel.local_thumbnail,
    activeSlide.remote_url || reel.thumbnail_url
  );
  const videoSrc = getVideoStreamUrl(
    reel.id,
    postType === "CAROUSEL" ? slideIdx : undefined
  );

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 dark:bg-zinc-950 ${
        isViral
          ? "border-zinc-950 shadow-sm dark:border-white/45"
          : isTrending
          ? "border-zinc-400 dark:border-white/25"
          : "border-zinc-200 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/25"
      }`}
    >
      {/* Clean Header Bar ABOVE media (keeps image 100% unfaded & unobstructed) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-zinc-200 px-3 py-2.5 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-xs font-bold text-zinc-950 dark:text-white">
            @{reel.creator_username}
          </span>
          {reel.creator_removed && (
            <span className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-zinc-600 dark:border-white/15 dark:bg-white/10 dark:text-zinc-300">
              Kept
            </span>
          )}
          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-700 dark:bg-white/10 dark:text-zinc-300">
            {reel.creator_niche}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isViral ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-white dark:text-zinc-950">
              <Flame className="h-3 w-3" />
              <span className="font-mono-tabular">{reel.outlier_score.toFixed(1)}x</span>
              <span>VIRAL</span>
            </span>
          ) : isTrending ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-zinc-400 bg-zinc-200 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
              <TrendingUp className="h-3 w-3" />
              <span className="font-mono-tabular">{reel.outlier_score.toFixed(1)}x</span>
            </span>
          ) : (
            <span className="rounded-full border border-zinc-200 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-zinc-600 dark:border-white/15 dark:text-zinc-300">
              {reel.outlier_score.toFixed(1)}x
            </span>
          )}

          <button
            type="button"
            onClick={() => onToggleBookmark(reel.id)}
            title={reel.is_bookmarked ? "Saved in Vault" : "Bookmark / Save Permanently"}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition active:scale-90 ${
              reel.is_bookmarked
                ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-white/30"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${
                reel.is_bookmarked ? "fill-white dark:fill-zinc-950" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Full-Size Unfaded Media Frame (No gradient fade, full natural aspect ratio) */}
      <div className="relative flex w-full items-center justify-center bg-black">
        {inlinePlaying && isVideoSlide ? (
          <video
            key={`${reel.id}-inline-${slideIdx}`}
            src={videoSrc}
            poster={thumbSrc || undefined}
            controls
            autoPlay
            playsInline
            className="max-h-[540px] w-full bg-black object-contain"
          />
        ) : thumbSrc ? (
          <div className="relative flex w-full items-center justify-center bg-black">
            <img
              src={thumbSrc}
              alt={`Post by @${reel.creator_username}`}
              onClick={() => (isVideoSlide ? setInlinePlaying(true) : onOpenMedia(reel))}
              className="max-h-[540px] w-full cursor-pointer object-contain"
              loading="lazy"
            />

            {isVideoSlide && (
              <button
                type="button"
                onClick={() => setInlinePlaying(true)}
                aria-label="Play video"
                className="absolute flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-black/70 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-black"
              >
                <Play className="ml-0.5 h-5 w-5 fill-white" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex h-64 w-full flex-col items-center justify-center bg-zinc-900 p-4 text-center">
            <Flame className="mb-2 h-8 w-8 text-zinc-600" />
            <span className="text-xs font-medium text-zinc-400">
              Media unavailable
            </span>
          </div>
        )}

        {/* Top-left crisp Format Pill */}
        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-white/25 bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase text-white backdrop-blur-sm">
          {postType === "CAROUSEL" ? (
            <Layers className="h-3 w-3" />
          ) : postType === "POST" ? (
            <ImageIcon className="h-3 w-3" />
          ) : (
            <Film className="h-3 w-3" />
          )}
          {postType === "POST" ? "STATIC" : postType}
        </span>

        {/* Top-right Full View Button */}
        <button
          type="button"
          onClick={() => onOpenMedia(reel)}
          title="Open Full Size View / Player"
          className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md border border-white/25 bg-black/75 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm transition hover:bg-black"
        >
          <Maximize2 className="h-3 w-3" />
          <span>Full</span>
        </button>

        {/* Carousel Slide Controls directly on the card */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInlinePlaying(false);
                setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
              }}
              aria-label="Previous slide"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/75 p-1.5 text-white transition hover:bg-black"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInlinePlaying(false);
                setSlideIdx((i) => (i + 1) % slides.length);
              }}
              aria-label="Next slide"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/75 p-1.5 text-white transition hover:bg-black"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full border border-white/25 bg-black/80 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
              {slideIdx + 1} / {slides.length}
            </div>
          </>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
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

          <p className="mt-2.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {reel.caption || "No caption captured for this post."}
          </p>
        </div>

        <div className="mt-3 space-y-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>Posted {formatRelativeTime(reel.posted_at || reel.created_at)}</span>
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
            <button
              type="button"
              onClick={() => onOpenMedia(reel)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 active:scale-[0.98] dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {isVideoSlide ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Play Full Video</span>
                </>
              ) : postType === "CAROUSEL" ? (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  <span>View Slides ({slides.length})</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>View Full Post</span>
                </>
              )}
            </button>

            <a
              href={reel.reel_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-2 text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/30 dark:hover:bg-white/10"
              title="Open on Instagram"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => onDeleteReel(reel.id)}
              title="Delete this fetched post"
              className="flex items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 p-2 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
