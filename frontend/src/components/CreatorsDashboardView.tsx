"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  Film,
  Filter,
  Image as ImageIcon,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { api, getThumbnailUrl } from "@/lib/api";
import { formatCompactNumber } from "@/lib/format";
import {
  Creator,
  CreatorPerformanceRow,
  CreatorsAnalytics,
  Reel,
} from "@/lib/types";

interface CreatorsDashboardViewProps {
  creators: Creator[];
  niches: string[];
  onExtractScript: (reel: Reel) => void;
  extractingReelId: number | null;
}

type MetricKey = "views" | "likes" | "comments" | "engagement_rate";
type BreakdownTab = "creators" | "posts" | "types" | "niches" | "days";

const METRIC_CONFIG: Record<
  MetricKey,
  {
    label: string;
    color: string;
    activeBg: string;
    checkBg: string;
  }
> = {
  views: {
    label: "Total Views",
    color: "#2563eb",
    activeBg: "bg-blue-50 dark:bg-blue-950/35",
    checkBg: "bg-blue-600",
  },
  likes: {
    label: "Total Likes",
    color: "#7c3aed",
    activeBg: "bg-violet-50 dark:bg-violet-950/35",
    checkBg: "bg-violet-600",
  },
  comments: {
    label: "Total Comments",
    color: "#059669",
    activeBg: "bg-emerald-50 dark:bg-emerald-950/35",
    checkBg: "bg-emerald-600",
  },
  engagement_rate: {
    label: "Avg Engagement %",
    color: "#d97706",
    activeBg: "bg-amber-50 dark:bg-amber-950/35",
    checkBg: "bg-amber-600",
  },
};

export function CreatorsDashboardView({
  creators,
  niches,
  onExtractScript,
  extractingReelId,
}: CreatorsDashboardViewProps) {
  const [days, setDays] = useState<number>(28);
  const [postType, setPostType] = useState<string>("all");
  const [creatorId, setCreatorId] = useState<number | null>(null);
  const [niche, setNiche] = useState<string>("all");
  const [minViews, setMinViews] = useState<string>("");
  const [minLikes, setMinLikes] = useState<string>("");
  const [minComments, setMinComments] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily");
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);

  const [activeMetrics, setActiveMetrics] = useState<Record<MetricKey, boolean>>({
    views: true,
    likes: true,
    comments: true,
    engagement_rate: false,
  });

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>("creators");
  const [tableSearch, setTableSearch] = useState("");
  const [sortCol, setSortCol] = useState<string>("views");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const [analytics, setAnalytics] = useState<CreatorsAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getCreatorsAnalytics({
        days,
        post_type: postType,
        creator_id: creatorId,
        niche,
        min_views: minViews.trim() ? Number(minViews) : null,
        min_likes: minLikes.trim() ? Number(minLikes) : null,
        min_comments: minComments.trim() ? Number(minComments) : null,
        status: statusFilter,
        granularity,
      });
      setAnalytics(res);
    } catch (err) {
      console.error("Failed loading creators analytics:", err);
    } finally {
      setLoading(false);
    }
  }, [days, postType, creatorId, niche, minViews, minLikes, minComments, statusFilter, granularity]);

  useEffect(() => {
    const t = setTimeout(fetchAnalytics, 150);
    return () => clearTimeout(t);
  }, [fetchAnalytics]);

  const toggleMetric = (key: MetricKey) => {
    setActiveMetrics((prev) => {
      const enabledCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && enabledCount === 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  const resetFilters = () => {
    setDays(28);
    setPostType("all");
    setCreatorId(null);
    setNiche("all");
    setMinViews("");
    setMinLikes("");
    setMinComments("");
    setStatusFilter("all");
    setTableSearch("");
  };

  const hasCustomFilters =
    days !== 28 ||
    postType !== "all" ||
    creatorId !== null ||
    niche !== "all" ||
    minViews.trim() !== "" ||
    minLikes.trim() !== "" ||
    minComments.trim() !== "" ||
    statusFilter !== "all";

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
  };

  const handleExportCsv = () => {
    if (!analytics) return;
    const rows: string[][] = [
      ["Username", "Niche", "Posts", "Reels", "Static Posts", "Carousels", "Views", "Likes", "Comments", "Avg Eng %", "Viral Outliers"],
      ...analytics.creators_breakdown.map((c) => [
        `@${c.username}`,
        c.niche,
        String(c.posts_count),
        String(c.reels_count),
        String(c.static_count),
        String(c.carousel_count),
        String(c.views),
        String(c.likes),
        String(c.comments),
        c.avg_engagement_rate.toFixed(2),
        String(c.viral_count),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `creators-performance-${days === 0 ? "all" : `${days}d`}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sortedCreators = useMemo(() => {
    if (!analytics) return [];
    const q = tableSearch.trim().toLowerCase();
    const filtered = analytics.creators_breakdown.filter((c) =>
      q ? c.username.toLowerCase().includes(q) || c.niche.toLowerCase().includes(q) : true
    );
    return [...filtered].sort((a, b) => {
      const getVal = (row: CreatorPerformanceRow): number => {
        switch (sortCol) {
          case "likes":
            return row.likes;
          case "comments":
            return row.comments;
          case "engagement":
            return row.avg_engagement_rate;
          case "posts":
            return row.posts_count;
          case "viral":
            return row.viral_count;
          default:
            return row.views;
        }
      };
      const diff = getVal(a) - getVal(b);
      return sortDir === "desc" ? -diff : diff;
    });
  }, [analytics, tableSearch, sortCol, sortDir]);

  const sortedPosts = useMemo(() => {
    if (!analytics) return [];
    const q = tableSearch.trim().toLowerCase();
    const filtered = analytics.top_posts.filter((p) =>
      q
        ? p.creator_username.toLowerCase().includes(q) ||
          (p.caption || "").toLowerCase().includes(q)
        : true
    );
    return [...filtered].sort((a, b) => {
      const getVal = (row: Reel): number => {
        switch (sortCol) {
          case "likes":
            return row.likes;
          case "comments":
            return row.comments;
          case "engagement":
            return row.engagement_rate;
          case "viral":
            return row.outlier_score;
          default:
            return row.views;
        }
      };
      const diff = getVal(a) - getVal(b);
      return sortDir === "desc" ? -diff : diff;
    });
  }, [analytics, tableSearch, sortCol, sortDir]);

  const series = analytics?.series || [];
  const chartW = 960;
  const chartH = 260;
  const padL = 16;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const maxValues = useMemo(() => {
    return {
      views: Math.max(1, ...series.map((s) => s.views)),
      likes: Math.max(1, ...series.map((s) => s.likes)),
      comments: Math.max(1, ...series.map((s) => s.comments)),
      engagement_rate: Math.max(1, ...series.map((s) => s.engagement_rate)),
    };
  }, [series]);

  const buildPath = (key: MetricKey) => {
    if (series.length === 0) return "";
    const maxV = maxValues[key];
    return series
      .map((pt, idx) => {
        const x =
          series.length === 1
            ? padL + innerW / 2
            : padL + (idx / (series.length - 1)) * innerW;
        const val = pt[key];
        const y = padT + innerH - (val / maxV) * innerH;
        return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const timeOptions = [
    { days: 1, label: "24 hours" },
    { days: 7, label: "7 days" },
    { days: 28, label: "28 days" },
    { days: 90, label: "3 months" },
    { days: 180, label: "6 months" },
    { days: 0, label: "All time" },
  ];

  const SortHeader = ({ col, label }: { col: string; label: string }) => {
    const active = sortCol === col;
    return (
      <button
        type="button"
        onClick={() => handleSort(col)}
        className={`inline-flex items-center gap-1 font-semibold transition ${
          active
            ? "text-zinc-950 dark:text-white"
            : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        }`}
      >
        {active && (sortDir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
        <span>{label}</span>
      </button>
    );
  };

  const summary = analytics?.summary;

  return (
    <div className="space-y-4">
      {/* Top GSC-style Header & Controls */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-zinc-950 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Creators Performance Dashboard
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Analyze creator views, likes, comments &amp; engagement across Reels, Static Posts, and Carousels
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!analytics || analytics.creators_breakdown.length === 0}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-40 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>

        {/* Timeframe + Type + Add Filter Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Timeframe Segmented Pills */}
            <div className="flex flex-wrap items-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-black">
              {timeOptions.map((opt) => {
                const active = days === opt.days;
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setDays(opt.days)}
                    className={`flex items-center gap-1 border-r border-zinc-200 px-3 py-1.5 text-xs font-medium transition last:border-r-0 dark:border-white/10 ${
                      active
                        ? "bg-zinc-950 font-semibold text-white dark:bg-white dark:text-zinc-950"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-200"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Content type"
              value={postType}
              onChange={(e) => setPostType(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-zinc-200 dark:focus:border-white/40"
            >
              <option value="all">Content type: All</option>
              <option value="REEL">Content type: Reels (Videos)</option>
              <option value="POST">Content type: Static Posts</option>
              <option value="CAROUSEL">Content type: Carousels</option>
            </select>

            <select
              aria-label="Filter by creator username"
              value={creatorId ?? ""}
              onChange={(e) => setCreatorId(e.target.value ? Number(e.target.value) : null)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-zinc-200 dark:focus:border-white/40"
            >
              <option value="">Creator: All (@{creators.length})</option>
              {creators.map((c) => (
                <option key={c.id} value={c.id}>
                  @{c.username} ({c.niche})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showFiltersPanel || minViews || minLikes || minComments || niche !== "all" || statusFilter !== "all"
                  ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-zinc-300 dark:hover:border-white/25"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>+ Add filter</span>
            </button>

            {hasCustomFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset filters</span>
              </button>
            )}
          </div>

          <select
            aria-label="Chart granularity"
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as "daily" | "weekly" | "monthly")}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-900 outline-none dark:border-white/10 dark:bg-black dark:text-zinc-200"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>

        {/* Expandable Metric Threshold Filters */}
        {showFiltersPanel && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-white/10 dark:bg-black sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase text-zinc-500">
                Min Views
              </label>
              <input
                type="number"
                min={0}
                value={minViews}
                onChange={(e) => setMinViews(e.target.value)}
                placeholder="e.g. 10000"
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono-tabular text-xs text-zinc-950 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-zinc-950 dark:text-white dark:focus:border-white/40"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase text-zinc-500">
                Min Likes
              </label>
              <input
                type="number"
                min={0}
                value={minLikes}
                onChange={(e) => setMinLikes(e.target.value)}
                placeholder="e.g. 500"
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono-tabular text-xs text-zinc-950 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-zinc-950 dark:text-white dark:focus:border-white/40"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase text-zinc-500">
                Min Comments
              </label>
              <input
                type="number"
                min={0}
                value={minComments}
                onChange={(e) => setMinComments(e.target.value)}
                placeholder="e.g. 25"
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono-tabular text-xs text-zinc-950 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-zinc-950 dark:text-white dark:focus:border-white/40"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase text-zinc-500">
                Niche
              </label>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-950 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-white"
              >
                <option value="all">All Niches</option>
                {niches.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase text-zinc-500">
                Outlier Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-950 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-white"
              >
                <option value="all">All Posts</option>
                <option value="viral">Viral Only (2x+)</option>
                <option value="trending">Trending (1.5x+)</option>
              </select>
            </div>
          </div>
        )}

        {/* 4 GSC-Style Color-Coded KPI Toggle Cards */}
        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10 lg:grid-cols-4">
          {(
            [
              {
                key: "views" as MetricKey,
                value: summary ? formatCompactNumber(summary.total_views) : "—",
                sub: summary ? `${summary.total_posts} posts` : "",
              },
              {
                key: "likes" as MetricKey,
                value: summary ? formatCompactNumber(summary.total_likes) : "—",
                sub: "Total likes",
              },
              {
                key: "comments" as MetricKey,
                value: summary ? formatCompactNumber(summary.total_comments) : "—",
                sub: "Total comments",
              },
              {
                key: "engagement_rate" as MetricKey,
                value: summary ? `${summary.avg_engagement_rate.toFixed(2)}%` : "—",
                sub: summary ? `Avg ${summary.avg_outlier_score.toFixed(1)}x outlier` : "",
              },
            ] as const
          ).map((card) => {
            const cfg = METRIC_CONFIG[card.key];
            const active = activeMetrics[card.key];
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => toggleMetric(card.key)}
                className={`flex flex-col justify-between border-b border-r border-zinc-200 p-4 text-left transition last:border-r-0 dark:border-white/10 lg:border-b-0 ${
                  active ? `${cfg.activeBg}` : "bg-zinc-50 hover:bg-zinc-100 dark:bg-black dark:hover:bg-white/[0.03]"
                }`}
                style={{
                  borderTop: active ? `3px solid ${cfg.color}` : "3px solid transparent",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        active
                          ? `${cfg.checkBg} border-transparent text-white`
                          : "border-zinc-400 bg-transparent dark:border-zinc-600"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      {cfg.label}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-mono-tabular text-2xl font-bold text-zinc-950 dark:text-white sm:text-3xl">
                    {card.value}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{card.sub}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Multi-Line Performance SVG Chart */}
        <div className="relative mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-white/10 dark:bg-black">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading performance chart...
            </div>
          ) : series.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-zinc-500">
              <p>No posts match the selected timeframe &amp; filters.</p>
              <p className="mt-1">Try switching to &ldquo;All time&rdquo; or syncing your creators.</p>
            </div>
          ) : (
            <div className="relative">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-64 w-full overflow-visible"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                  const y = padT + t * innerH;
                  return (
                    <line
                      key={i}
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-zinc-200 dark:text-white/10"
                      strokeDasharray={i === 4 ? undefined : "3 3"}
                    />
                  );
                })}

                {(Object.keys(METRIC_CONFIG) as MetricKey[]).map((key) => {
                  if (!activeMetrics[key]) return null;
                  const path = buildPath(key);
                  return (
                    <path
                      key={key}
                      d={path}
                      fill="none"
                      stroke={METRIC_CONFIG[key].color}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}

                {series.map((pt, idx) => {
                  const x =
                    series.length === 1
                      ? padL + innerW / 2
                      : padL + (idx / (series.length - 1)) * innerW;
                  const colW = series.length === 1 ? innerW : innerW / series.length;
                  const isHovered = hoveredIdx === idx;

                  return (
                    <g key={pt.sort_key}>
                      {isHovered && (
                        <line
                          x1={x}
                          x2={x}
                          y1={padT}
                          y2={padT + innerH}
                          stroke="currentColor"
                          className="text-zinc-400 dark:text-white/30"
                          strokeWidth={1}
                        />
                      )}

                      {(Object.keys(METRIC_CONFIG) as MetricKey[]).map((key) => {
                        if (!activeMetrics[key]) return null;
                        const y = padT + innerH - (pt[key] / maxValues[key]) * innerH;
                        return (
                          <circle
                            key={key}
                            cx={x}
                            cy={y}
                            r={isHovered ? 5 : series.length <= 15 ? 3 : 0}
                            fill={METRIC_CONFIG[key].color}
                            className="stroke-white dark:stroke-black"
                            strokeWidth={1.5}
                          />
                        );
                      })}

                      {(series.length <= 10 ||
                        idx === 0 ||
                        idx === series.length - 1 ||
                        idx % Math.ceil(series.length / 8) === 0) && (
                        <text
                          x={x}
                          y={chartH - 6}
                          textAnchor="middle"
                          fill="#71717a"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {pt.date_label}
                        </text>
                      )}

                      <rect
                        x={x - colW / 2}
                        y={padT}
                        width={Math.max(10, colW)}
                        height={innerH}
                        fill="transparent"
                        onMouseEnter={() => setHoveredIdx(idx)}
                      />
                    </g>
                  );
                })}
              </svg>

              {hoveredIdx !== null && series[hoveredIdx] && (
                <div className="pointer-events-none absolute right-4 top-3 z-10 min-w-[190px] rounded-xl border border-zinc-300 bg-white/95 p-3 text-xs shadow-xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-950/95">
                  <div className="mb-1.5 flex items-center justify-between border-b border-zinc-200 pb-1 dark:border-white/10">
                    <span className="font-bold text-zinc-950 dark:text-white">
                      {series[hoveredIdx].date_label}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-zinc-500">
                      {series[hoveredIdx].posts_count} posts
                    </span>
                  </div>
                  <div className="space-y-1 font-mono-tabular">
                    {activeMetrics.views && (
                      <div className="flex justify-between text-blue-600 dark:text-blue-400">
                        <span>Views:</span>
                        <span className="font-bold">{series[hoveredIdx].views.toLocaleString()}</span>
                      </div>
                    )}
                    {activeMetrics.likes && (
                      <div className="flex justify-between text-violet-600 dark:text-violet-400">
                        <span>Likes:</span>
                        <span className="font-bold">{series[hoveredIdx].likes.toLocaleString()}</span>
                      </div>
                    )}
                    {activeMetrics.comments && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Comments:</span>
                        <span className="font-bold">{series[hoveredIdx].comments.toLocaleString()}</span>
                      </div>
                    )}
                    {activeMetrics.engagement_rate && (
                      <div className="flex justify-between text-amber-600 dark:text-amber-400">
                        <span>Eng %:</span>
                        <span className="font-bold">{series[hoveredIdx].engagement_rate.toFixed(2)}%</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom GSC-Style Breakdown Tabs & Sortable Data Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-white/10 dark:bg-zinc-950">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 pt-2 dark:border-white/10">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: "creators", label: "CREATORS" },
                { id: "posts", label: "TOP POSTS" },
                { id: "types", label: "CONTENT TYPES" },
                { id: "niches", label: "NICHES" },
                { id: "days", label: "DAYS" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBreakdownTab(tab.id)}
                className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                  breakdownTab === tab.id
                    ? "border-zinc-950 text-zinc-950 dark:border-white dark:text-white"
                    : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative mb-2 sm:mb-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter table..."
              className="w-48 rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-2.5 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/10 dark:bg-black dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {breakdownTab === "creators" && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Creator Username</th>
                  <th className="px-3 py-3">Niche</th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="posts" label="Posts (R/S/C)" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="views" label="Views" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="likes" label="Likes" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="comments" label="Comments" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="engagement" label="Eng %" />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortHeader col="viral" label="Viral (2x+)" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {sortedCreators.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                      No creators match your current filters.
                    </td>
                  </tr>
                ) : (
                  sortedCreators.map((row) => {
                    const avatar = getThumbnailUrl(row.avatar_local);
                    const isSelected = creatorId === row.creator_id;
                    return (
                      <tr
                        key={row.creator_id}
                        onClick={() =>
                          setCreatorId((cur) => (cur === row.creator_id ? null : row.creator_id))
                        }
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-zinc-100 dark:bg-white/10"
                            : "hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                        }`}
                        title="Click to filter chart & KPIs to this creator"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {avatar ? (
                              <img
                                src={avatar}
                                alt={row.username}
                                className="h-7 w-7 rounded-full border border-zinc-200 object-cover dark:border-white/15"
                              />
                            ) : (
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-200 text-[11px] font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                                {row.username[0]?.toUpperCase()}
                              </div>
                            )}
                            <div>
                              <span className="font-semibold text-zinc-950 dark:text-white">
                                @{row.username}
                              </span>
                              {isSelected && (
                                <span className="ml-2 rounded bg-zinc-950 px-1.5 py-0.5 text-[10px] text-white dark:bg-white dark:text-zinc-950">
                                  Selected
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-md border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-800 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                            {row.niche}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-zinc-600 dark:text-zinc-300">
                          <span className="font-bold text-zinc-950 dark:text-white">{row.posts_count}</span>
                          <span className="ml-1.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                            ({row.reels_count}/{row.static_count}/{row.carousel_count})
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                          {formatCompactNumber(row.views)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-violet-600 dark:text-violet-400">
                          {formatCompactNumber(row.likes)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCompactNumber(row.comments)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-amber-600 dark:text-amber-400">
                          {row.avg_engagement_rate.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                          {row.viral_count}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {breakdownTab === "posts" && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Post / Creator</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="views" label="Views" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="likes" label="Likes" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="comments" label="Comments" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="engagement" label="Eng %" />
                  </th>
                  <th className="px-3 py-3 text-right">
                    <SortHeader col="viral" label="Multiplier" />
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {sortedPosts.map((p) => {
                  const thumb = getThumbnailUrl(p.local_thumbnail, p.thumbnail_url);
                  const extracting = extractingReelId === p.id;
                  const pType = (p.post_type || "REEL").toUpperCase();
                  return (
                    <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {thumb && (
                            <img
                              src={thumb}
                              alt={p.creator_username}
                              className="h-10 w-8 shrink-0 rounded object-cover"
                            />
                          )}
                          <div className="min-w-0 max-w-xs">
                            <p className="font-semibold text-zinc-950 dark:text-white">
                              @{p.creator_username}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                              {p.caption || "No caption"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200">
                          {pType === "CAROUSEL" ? (
                            <Layers className="h-3 w-3" />
                          ) : pType === "POST" ? (
                            <ImageIcon className="h-3 w-3" />
                          ) : (
                            <Film className="h-3 w-3" />
                          )}
                          {pType === "POST" ? "STATIC" : pType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                        {formatCompactNumber(p.views)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-violet-600 dark:text-violet-400">
                        {formatCompactNumber(p.likes)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCompactNumber(p.comments)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-amber-600 dark:text-amber-400">
                        {p.engagement_rate.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                        {p.outlier_score.toFixed(1)}x
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={p.reel_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:text-zinc-950 dark:border-white/15 dark:text-zinc-300 dark:hover:text-white"
                            title="Open on Instagram"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          {pType !== "POST" && (
                            <button
                              type="button"
                              onClick={() => onExtractScript(p)}
                              disabled={extracting}
                              className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                            >
                              {extracting ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              <span>{p.has_script ? "Script" : "Extract"}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {breakdownTab === "types" && analytics && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Content Format</th>
                  <th className="px-3 py-3 text-right">Posts Count</th>
                  <th className="px-3 py-3 text-right">Total Views</th>
                  <th className="px-3 py-3 text-right">Total Likes</th>
                  <th className="px-3 py-3 text-right">Total Comments</th>
                  <th className="px-3 py-3 text-right">Avg Eng %</th>
                  <th className="px-4 py-3 text-right">Viral (2x+)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {analytics.content_type_breakdown.map((row) => (
                  <tr
                    key={row.post_type}
                    onClick={() => setPostType(row.post_type)}
                    className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-white">
                      {row.post_type === "REEL"
                        ? "Reels (Videos)"
                        : row.post_type === "POST"
                        ? "Static Posts"
                        : "Carousels"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular text-zinc-700 dark:text-zinc-200">
                      {row.count}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                      {formatCompactNumber(row.views)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-violet-600 dark:text-violet-400">
                      {formatCompactNumber(row.likes)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCompactNumber(row.comments)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular text-amber-600 dark:text-amber-400">
                      {row.avg_engagement_rate.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                      {row.viral_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {breakdownTab === "niches" && analytics && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Niche Tag</th>
                  <th className="px-3 py-3 text-right">Creators</th>
                  <th className="px-3 py-3 text-right">Posts</th>
                  <th className="px-3 py-3 text-right">Views</th>
                  <th className="px-3 py-3 text-right">Likes</th>
                  <th className="px-3 py-3 text-right">Comments</th>
                  <th className="px-4 py-3 text-right">Viral (2x+)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {analytics.niche_breakdown.map((row) => (
                  <tr
                    key={row.niche}
                    onClick={() => setNiche(row.niche)}
                    className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-white">
                      {row.niche}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular text-zinc-600 dark:text-zinc-300">
                      {row.creators_count}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular text-zinc-800 dark:text-zinc-200">
                      {row.posts_count}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                      {formatCompactNumber(row.views)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-violet-600 dark:text-violet-400">
                      {formatCompactNumber(row.likes)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCompactNumber(row.comments)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                      {row.viral_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {breakdownTab === "days" && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Period ({granularity})</th>
                  <th className="px-3 py-3 text-right">Posts</th>
                  <th className="px-3 py-3 text-right">Views</th>
                  <th className="px-3 py-3 text-right">Likes</th>
                  <th className="px-3 py-3 text-right">Comments</th>
                  <th className="px-4 py-3 text-right">Avg Eng %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {[...series].reverse().map((row) => (
                  <tr key={row.sort_key} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5 font-mono-tabular font-semibold text-zinc-950 dark:text-white">
                      {row.date_label}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular text-zinc-600 dark:text-zinc-300">
                      {row.posts_count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                      {row.views.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-violet-600 dark:text-violet-400">
                      {row.likes.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                      {row.comments.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular text-amber-600 dark:text-amber-400">
                      {row.engagement_rate.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
