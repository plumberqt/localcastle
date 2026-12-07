"use client";

import React, { useState } from "react";
import {
  Bookmark,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { formatCompactNumber, formatTimestampSeconds } from "@/lib/format";
import { Reel, SavedScript, ScriptLanguage } from "@/lib/types";

interface ScriptModalProps {
  reel: Reel | null;
  script: SavedScript | null;
  defaultLanguage?: ScriptLanguage;
  isReextracting: boolean;
  onClose: () => void;
  onReextract: (reel: Reel, language: ScriptLanguage) => void;
  onToggleBookmark: (reelId: number) => void;
}

export function ScriptModal({
  reel,
  script,
  defaultLanguage = "english",
  isReextracting,
  onClose,
  onReextract,
  onToggleBookmark,
}: ScriptModalProps) {
  const [copiedHook, setCopiedHook] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [selectedLang, setSelectedLang] = useState<ScriptLanguage>(defaultLanguage);

  if (!reel || !script) return null;

  const copyText = async (text: string, which: "hook" | "script") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "hook") {
        setCopiedHook(true);
        setTimeout(() => setCopiedHook(false), 2000);
      } else {
        setCopiedScript(true);
        setTimeout(() => setCopiedScript(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-white/10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-zinc-950 dark:text-white">
                @{reel.creator_username}
              </span>
              <span className="rounded-md border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-800 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                {reel.creator_niche}
              </span>
              <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-zinc-900 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200">
                {reel.outlier_score.toFixed(1)}x ({formatCompactNumber(reel.views)} views)
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Transcribed offline with Whisper ({script.model_used})
              {script.duration_seconds ? ` · ${script.duration_seconds.toFixed(1)}s` : ""}
              {script.language ? ` · ${script.language.toUpperCase()}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleBookmark(reel.id)}
              title="Bookmark Permanently"
              className={`rounded-lg border p-2 transition ${
                reel.is_bookmarked
                  ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                  : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  reel.is_bookmarked ? "fill-white dark:fill-zinc-950" : ""
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Viral Hook Card */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-4 text-white dark:border-white/30 dark:bg-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
                <Flame className="h-4 w-4" />
                <span>Viral Hook (First 3 Seconds / Opening)</span>
              </div>
              <button
                type="button"
                onClick={() => copyText(script.hook_text, "hook")}
                className="flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20"
              >
                {copiedHook ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedHook ? "Copied Hook" : "Copy Hook"}</span>
              </button>
            </div>
            <p className="mt-2.5 text-base font-semibold leading-relaxed text-white">
              &ldquo;{script.hook_text}&rdquo;
            </p>
          </div>

          {/* Full Transcript */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Full Extracted Script
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {script.segments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowTimestamps((v) => !v)}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      showTimestamps
                        ? "border-zinc-950 bg-zinc-950 text-white dark:border-white/30 dark:bg-white/15 dark:text-white"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>Timestamps</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => copyText(script.full_transcript, "script")}
                  className="flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedScript ? "Copied Script!" : "Copy Script"}</span>
                </button>
              </div>
            </div>

            {showTimestamps && script.segments.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-white/10 dark:bg-black">
                {script.segments.map((seg, idx) => {
                  const isHookSeg = seg.start < 3.5;
                  return (
                    <div
                      key={idx}
                      className={`flex gap-3 rounded-lg px-2.5 py-1.5 text-sm ${
                        isHookSeg
                          ? "bg-zinc-200/80 font-medium text-zinc-950 dark:bg-white/10 dark:text-white"
                          : "text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      <span className="shrink-0 pt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                        {formatTimestampSeconds(seg.start)}
                      </span>
                      <span className="leading-relaxed">{seg.text}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-800 dark:border-white/10 dark:bg-black dark:text-zinc-200">
                {script.full_transcript}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-white/10 dark:bg-black">
          <a
            href={reel.reel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 transition hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Original Reel on Instagram</span>
          </a>

          <div className="flex items-center gap-2">
            <select
              aria-label="Re-extract script language"
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value as ScriptLanguage)}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 outline-none dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="english">English</option>
              <option value="hinglish">Hinglish (Roman)</option>
              <option value="hindi">Hindi (Devanagari)</option>
            </select>

            <button
              type="button"
              onClick={() => onReextract(reel, selectedLang)}
              disabled={isReextracting}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/10"
            >
              {isReextracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{isReextracting ? "Re-transcribing..." : "Re-extract"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
