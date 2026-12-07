"use client";

import React from "react";
import {
  ArrowUpDown,
  Bookmark,
  Film,
  Flame,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Search,
  TrendingUp,
} from "lucide-react";
import { Creator } from "@/lib/types";

interface FilterBarProps {
  niches: string[];
  creators: Creator[];
  selectedPostType: string;
  onPostTypeChange: (postType: string) => void;
  selectedNiche: string;
  onNicheChange: (niche: string) => void;
  selectedCreatorId: number | null;
  onCreatorChange: (id: number | null) => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  selectedSort: string;
  onSortChange: (sort: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  resultCount: number;
}

export function FilterBar({
  niches,
  creators,
  selectedPostType,
  onPostTypeChange,
  selectedNiche,
  onNicheChange,
  selectedCreatorId,
  onCreatorChange,
  selectedStatus,
  onStatusChange,
  selectedSort,
  onSortChange,
  searchQuery,
  onSearchChange,
  resultCount,
}: FilterBarProps) {
  const typeTabs = [
    { value: "all", label: "All Content", icon: LayoutGrid },
    { value: "REEL", label: "Reels", icon: Film },
    { value: "POST", label: "Static Posts", icon: ImageIcon },
    { value: "CAROUSEL", label: "Carousels", icon: Layers },
  ];

  const statusOptions = [
    { value: "all", label: "All", icon: null },
    { value: "viral", label: "Viral Only (2x+)", icon: Flame },
    { value: "trending", label: "Trending (1.5x+)", icon: TrendingUp },
    { value: "bookmarked", label: "Bookmarked", icon: Bookmark },
  ];

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-zinc-950 sm:p-4">
      {/* Row 0: Content Type Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-white/10 dark:bg-black">
          {typeTabs.map((tab) => {
            const Icon = tab.icon;
            const active = selectedPostType === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onPostTypeChange(tab.value)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                    : "text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search captions, @creator, hooks..."
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-white/40"
          />
        </div>
      </div>

      {/* Row 1: Niche Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onNicheChange("all")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedNiche === "all"
              ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
              : "border border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white"
          }`}
        >
          All Niches
        </button>
        {niches.map((niche) => (
          <button
            key={niche}
            type="button"
            onClick={() => onNicheChange(niche)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              selectedNiche === niche
                ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-white/25 dark:hover:text-white"
            }`}
          >
            {niche}
          </button>
        ))}
      </div>

      {/* Row 2: Status Tabs + Creator + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {statusOptions.map((opt) => {
            const Icon = opt.icon;
            const active = selectedStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onStatusChange(opt.value)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden font-mono-tabular text-[11px] text-zinc-500 sm:inline">
            {resultCount} {resultCount === 1 ? "item" : "items"}
          </span>

          <select
            aria-label="Filter by creator"
            value={selectedCreatorId ?? ""}
            onChange={(e) =>
              onCreatorChange(e.target.value ? Number(e.target.value) : null)
            }
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-zinc-200 dark:focus:border-white/40"
          >
            <option value="">All Creators</option>
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                @{c.username} ({c.niche})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 dark:border-white/10 dark:bg-black">
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Sort posts"
              value={selectedSort}
              onChange={(e) => onSortChange(e.target.value)}
              className="bg-transparent text-xs font-medium text-zinc-900 outline-none dark:text-zinc-200"
            >
              <option value="outlier_score" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Viral Multiplier
              </option>
              <option value="views" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Most Views
              </option>
              <option value="likes" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Most Likes
              </option>
              <option value="comments" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Most Comments
              </option>
              <option value="engagement_rate" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Engagement Rate
              </option>
              <option value="newest" className="bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white">
                Sort: Newest
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
