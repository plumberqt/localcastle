"use client";

import React, { useEffect, useState } from "react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Film,
  Heart,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Trash2,
  X,
} from "lucide-react";
import { getThumbnailUrl, getVideoStreamUrl } from "@/lib/api";
import { formatCompactNumber, formatRelativeTime } from "@/lib/format";
import { Reel } from "@/lib/types";

interface MediaViewerModalProps {
  reel: Reel | null;
  onClose: () => void;
  onToggleBookmark: (reelId: number) => void;
  onDeleteReel: (reelId: number) => void;
}

export function MediaViewerModal({
  reel,
  onClose,
  onToggleBookmark,
  onDeleteReel,
}: MediaViewerModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [videoLoading, setVideoLoading] = useState(false);

  useEffect(() => {
    setSlideIdx(0);
    setVideoLoading(reel?.post_type === "REEL");
  }, [reel]);

  useEffect(() => {
    if (!reel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      const total = reel.media_items?.length || 1;
      if (e.key === "ArrowRight" && total > 1) {
        setSlideIdx((i) => (i + 1) % total);
      } else if (e.key === "ArrowLeft" && total > 1) {
        setSlideIdx((i) => (i - 1 + total) % total);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reel, onClose]);

  if (!reel) return null;

  const postType = (reel.post_type || "REEL").toUpperCase();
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

  const currentSlide = slides[Math.min(slideIdx, slides.length - 1)];
  const isVideoSlide = postType === "REEL" || currentSlide.type === "video";
  const imageSrc = getThumbnailUrl(
    currentSlide.local_file || reel.local_thumbnail,
    currentSlide.remote_url || reel.thumbnail_url
  );
  const videoSrc = getVideoStreamUrl(
    reel.id,
    postType === "CAROUSEL" ? slideIdx : undefined
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-950 lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Full Uncropped Media Stage */}
        <div className="relative flex min-h-[340px] flex-1 items-center justify-center bg-black p-2 sm:min-h-[520px]">
          {isVideoSlide ? (
            <div className="relative flex h-full w-full items-center justify-center">
              {videoLoading && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/45 text-xs text-white">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span>Loading playable video...</span>
                </div>
              )}
              <video
                key={`${reel.id}-${slideIdx}`}
                src={videoSrc}
                poster={imageSrc || undefined}
                controls
                autoPlay
                playsInline
                onCanPlay={() => setVideoLoading(false)}
                onLoadedData={() => setVideoLoading(false)}
                onError={() => setVideoLoading(false)}
                className="max-h-[82vh] w-auto max-w-full rounded-lg bg-black object-contain"
              />
            </div>
          ) : imageSrc ? (
            <img
              src={imageSrc}
              alt={`Post by @${reel.creator_username}`}
              className="max-h-[82vh] w-auto max-w-full rounded-lg object-contain"
            />
          ) : (
            <div className="text-xs text-zinc-400">Media unavailable</div>
          )}

          {/* Carousel Controls */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/75 p-2 text-white transition hover:bg-black"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/75 p-2 text-white transition hover:bg-black"
                aria-label="Next slide"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-1">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSlideIdx(i)}
                    className={`h-2 rounded-full transition-all ${
                      i === slideIdx ? "w-5 bg-white" : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                    aria-label={`Go to slide ${i + 1}`}
                  />
                ))}
                <span className="ml-1 font-mono-tabular text-[11px] font-bold text-white">
                  {slideIdx + 1}/{slides.length}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right: Metadata & Actions */}
        <div className="flex w-full shrink-0 flex-col justify-between border-t border-zinc-200 dark:border-white/10 lg:w-88 lg:border-l lg:border-t-0">
          <div className="space-y-4 overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-zinc-950 dark:text-white">
                    @{reel.creator_username}
                  </span>
                  {reel.creator_removed && (
                    <span className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-white/15 dark:bg-white/10 dark:text-zinc-300">
                      Archived
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-800 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                    {postType === "CAROUSEL" ? (
                      <Layers className="h-3 w-3" />
                    ) : postType === "POST" ? (
                      <ImageIcon className="h-3 w-3" />
                    ) : (
                      <Film className="h-3 w-3" />
                    )}
                    {postType === "POST" ? "STATIC POST" : postType}
                  </span>
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-white dark:text-zinc-950">
                    {reel.creator_niche}
                  </span>
                  <span className="rounded-md border border-zinc-300 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-zinc-900 dark:border-white/20 dark:text-white">
                    {reel.outlier_score.toFixed(1)}x
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-white/10 dark:bg-black">
              <div className="flex items-center gap-2 text-xs">
                <Eye className="h-3.5 w-3.5 text-zinc-500" />
                <div>
                  <p className="text-[10px] text-zinc-500">Views</p>
                  <p className="font-mono-tabular font-bold text-zinc-950 dark:text-white">
                    {formatCompactNumber(reel.views)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Heart className="h-3.5 w-3.5 text-zinc-500" />
                <div>
                  <p className="text-[10px] text-zinc-500">Likes</p>
                  <p className="font-mono-tabular font-bold text-zinc-950 dark:text-white">
                    {formatCompactNumber(reel.likes)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <MessageCircle className="h-3.5 w-3.5 text-zinc-500" />
                <div>
                  <p className="text-[10px] text-zinc-500">Comments</p>
                  <p className="font-mono-tabular font-bold text-zinc-950 dark:text-white">
                    {formatCompactNumber(reel.comments)}
                  </p>
                </div>
              </div>
              <div className="text-xs">
                <p className="text-[10px] text-zinc-500">Engagement</p>
                <p className="font-mono-tabular font-bold text-zinc-950 dark:text-white">
                  {reel.engagement_rate.toFixed(1)}%
                </p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Caption · Posted {formatRelativeTime(reel.posted_at || reel.created_at)}
              </p>
              <p className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                {reel.caption || "No caption captured."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-zinc-200 bg-zinc-50 p-4 dark:border-white/10 dark:bg-black">
            <button
              type="button"
              onClick={() => onToggleBookmark(reel.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                reel.is_bookmarked
                  ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                  : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-white/15 dark:bg-zinc-950 dark:text-white dark:hover:bg-white/10"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  reel.is_bookmarked ? "fill-white dark:fill-zinc-950" : ""
                }`}
              />
              <span>{reel.is_bookmarked ? "Saved" : "Save"}</span>
            </button>

            <a
              href={reel.reel_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-white/15 dark:bg-zinc-950 dark:text-white dark:hover:bg-white/10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Instagram</span>
            </a>

            <button
              type="button"
              onClick={() => {
                onDeleteReel(reel.id);
                onClose();
              }}
              title="Delete this post from local storage"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
