"use client";

import React from "react";
import { Activity, Loader2, X } from "lucide-react";
import { formatCompactNumber } from "@/lib/format";
import { MetricSnapshot, Reel } from "@/lib/types";

interface VelocityModalProps {
  reel: Reel | null;
  snapshots: MetricSnapshot[];
  loading: boolean;
  onClose: () => void;
}

export function VelocityModal({
  reel,
  snapshots,
  loading,
  onClose,
}: VelocityModalProps) {
  if (!reel) return null;

  const maxViews = Math.max(1, ...snapshots.map((s) => s.views));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                Viral Velocity — @{reel.creator_username}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Historical metric snapshots persisted locally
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

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading snapshot history...
            </div>
          ) : snapshots.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-white/10 dark:bg-black dark:text-zinc-400">
              No snapshots recorded yet. Run a sync to start tracking growth over time.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-white/10 dark:bg-black">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Views Trajectory ({snapshots.length} snapshots)
                </p>
                <div className="flex h-32 items-end gap-2">
                  {snapshots.map((snap) => {
                    const pct = Math.max(8, Math.round((snap.views / maxViews) * 100));
                    return (
                      <div
                        key={snap.id}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end"
                      >
                        <div
                          className="w-full max-w-[36px] rounded-t-md bg-zinc-900 transition-all group-hover:bg-zinc-600 dark:bg-white dark:group-hover:bg-zinc-300"
                          style={{ height: `${pct}%` }}
                          title={`${formatCompactNumber(snap.views)} views · ${snap.outlier_score.toFixed(1)}x`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
                    <tr>
                      <th className="px-3 py-2.5">Recorded</th>
                      <th className="px-3 py-2.5 text-right">Views</th>
                      <th className="px-3 py-2.5 text-right">Likes</th>
                      <th className="px-3 py-2.5 text-right">Eng %</th>
                      <th className="px-3 py-2.5 text-right">Multiplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                    {[...snapshots].reverse().map((s) => (
                      <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                        <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300">
                          {new Date(s.recorded_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-zinc-950 dark:text-white">
                          {formatCompactNumber(s.views)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-zinc-700 dark:text-zinc-300">
                          {formatCompactNumber(s.likes)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular text-zinc-900 dark:text-zinc-200">
                          {s.engagement_rate.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                          {s.outlier_score.toFixed(2)}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
