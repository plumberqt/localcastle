"use client";

import React, { useState } from "react";
import { Loader2, Plus, UserPlus, X } from "lucide-react";

interface AddCreatorModalProps {
  open: boolean;
  defaultPostsLimit?: number;
  onClose: () => void;
  onAdd: (payload: {
    identifier: string;
    niche: string;
    posts_limit?: number | null;
    sync_immediately: boolean;
  }) => Promise<void>;
}

const SUGGESTED_NICHES = [
  "Tech",
  "Finance",
  "Fitness",
  "AI",
  "Marketing",
  "Business",
  "Lifestyle",
];

export function AddCreatorModal({
  open,
  defaultPostsLimit = 12,
  onClose,
  onAdd,
}: AddCreatorModalProps) {
  const [identifier, setIdentifier] = useState("");
  const [niche, setNiche] = useState("Tech");
  const [postsLimit, setPostsLimit] = useState<string>("");
  const [syncImmediately, setSyncImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError("Please enter an Instagram profile URL or @username.");
      return;
    }
    const parsedLimit = postsLimit.trim()
      ? Math.max(1, Math.min(200, Number(postsLimit.trim())))
      : null;
    if (postsLimit.trim() && Number.isNaN(parsedLimit)) {
      setError("Posts to extract must be a valid number between 1 and 200.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAdd({
        identifier: identifier.trim(),
        niche: niche.trim() || "General",
        posts_limit: parsedLimit,
        sync_immediately: syncImmediately,
      });
      setIdentifier("");
      setPostsLimit("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add creator.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                Add Target Creator
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Track Reels, Static Posts &amp; Carousels
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Instagram Profile URL or Username
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="https://instagram.com/hormozi or @hormozi"
              autoFocus
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/15 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Niche Tag
            </label>
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g., Tech, Finance, Fitness"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/15 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/50"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUGGESTED_NICHES.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setNiche(tag)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    niche === tag
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Posts to Extract (Reels + Static + Carousels)
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={postsLimit}
              onChange={(e) => setPostsLimit(e.target.value)}
              placeholder={`Default (${defaultPostsLimit} posts) — enter any number 1-200`}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/15 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/50"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300">
            <input
              type="checkbox"
              checked={syncImmediately}
              onChange={(e) => setSyncImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-400 accent-zinc-950 dark:accent-white"
            />
            <span>Scrape latest posts immediately after adding</span>
          </label>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-white/15 dark:text-zinc-300 dark:hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Creator</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
