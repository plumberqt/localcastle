"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Cookie,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Moon,
  ShieldAlert,
  Sun,
  Trash2,
  Wifi,
  X,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import { AppSettings, ScriptLanguage, SyncStatus } from "@/lib/types";

interface SettingsViewProps {
  settings: AppSettings | null;
  syncStatus: SyncStatus | null;
  theme: "dark" | "light";
  onSetTheme: (theme: "dark" | "light") => void;
  onLaunchBurnerLogin: () => Promise<void>;
  onCredentialsLogin: (
    username: string,
    password: string
  ) => Promise<{ success: boolean; message: string }>;
  onSaveSessionId: (
    sessionid: string
  ) => Promise<{ success: boolean; message: string }>;
  onCancelLogin: () => Promise<void>;
  onClearSession: () => Promise<void>;
  onChangeWhisperModel: (model: "base" | "small") => Promise<void>;
  onChangeScriptLanguage: (language: ScriptLanguage) => Promise<void>;
  onChangePostsLimit: (count: number) => Promise<void>;
}

export function SettingsView({
  settings,
  syncStatus,
  theme,
  onSetTheme,
  onLaunchBurnerLogin,
  onCredentialsLogin,
  onSaveSessionId,
  onCancelLogin,
  onClearSession,
  onChangeWhisperModel,
  onChangeScriptLanguage,
  onChangePostsLimit,
}: SettingsViewProps) {
  const [busySessionId, setBusySessionId] = useState(false);
  const [sessionIdInput, setSessionIdInput] = useState("");
  const [showSessionId, setShowSessionId] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [showAltLogins, setShowAltLogins] = useState(false);
  const [busyLogin, setBusyLogin] = useState(false);
  const [busyCreds, setBusyCreds] = useState(false);
  const [busyModel, setBusyModel] = useState(false);
  const [postsLimitInput, setPostsLimitInput] = useState<string>(
    String(settings?.posts_per_creator ?? 12)
  );
  const [busyPostsLimit, setBusyPostsLimit] = useState(false);
  const [igUser, setIgUser] = useState("");
  const [igPass, setIgPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [credFeedback, setCredFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const session = settings?.session;

  const handleSessionIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionIdInput.trim()) return;
    setBusySessionId(true);
    setSessionFeedback(null);
    try {
      const res = await onSaveSessionId(sessionIdInput.trim());
      setSessionFeedback({ ok: res.success, text: res.message });
      if (res.success) {
        setSessionIdInput("");
      }
    } catch (err) {
      setSessionFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Failed saving sessionid.",
      });
    } finally {
      setBusySessionId(false);
    }
  };

  const handleLoginClick = async () => {
    setBusyLogin(true);
    setCredFeedback(null);
    try {
      await onLaunchBurnerLogin();
    } finally {
      setBusyLogin(false);
    }
  };

  const handleCredsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!igUser.trim() || !igPass) return;
    setBusyCreds(true);
    setCredFeedback(null);
    try {
      const res = await onCredentialsLogin(igUser.trim(), igPass);
      setCredFeedback({ ok: res.success, text: res.message });
      if (res.success) {
        setIgPass("");
      }
    } catch (err) {
      setCredFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Login failed.",
      });
    } finally {
      setBusyCreds(false);
    }
  };

  const handleModelSwitch = async (model: "base" | "small") => {
    setBusyModel(true);
    try {
      await onChangeWhisperModel(model);
    } finally {
      setBusyModel(false);
    }
  };

  const handleSavePostsLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(200, Number(postsLimitInput) || 12));
    setPostsLimitInput(String(num));
    setBusyPostsLimit(true);
    try {
      await onChangePostsLimit(num);
    } finally {
      setBusyPostsLimit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Burner Instagram Account Session Helper */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                <Cookie className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Instagram Session Connection
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Paste your burner `sessionid` cookie once — saved locally in `data/ig_session.json`.
                </p>
              </div>
            </div>

            {session?.connected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-zinc-950">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 dark:border-white/20 dark:bg-white/10 dark:text-zinc-200">
                <ShieldAlert className="h-3.5 w-3.5" />
                Not Connected
              </span>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-700 dark:border-white/10 dark:bg-black dark:text-zinc-300">
            <p>{session?.message || "Checking session state..."}</p>
            {session?.last_updated && (
              <p className="mt-1 text-[11px] text-zinc-500">
                Last saved: {formatRelativeTime(session.last_updated)}
              </p>
            )}
          </div>

          {/* Primary Method: Paste sessionid cookie */}
          <form
            onSubmit={handleSessionIdSubmit}
            className="mt-4 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-white/15 dark:bg-black"
          >
            <div>
              <p className="text-xs font-bold text-zinc-950 dark:text-white">
                Quick Setup: Paste Instagram `sessionid` Cookie
              </p>
              <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                <li>
                  Open <span className="text-zinc-900 dark:text-zinc-200">instagram.com</span> logged
                  into your burner account in Chrome/Edge
                </li>
                <li>
                  Press{" "}
                  <kbd className="rounded bg-zinc-200 px-1 py-0.5 text-[10px] text-zinc-900 dark:bg-white/10 dark:text-zinc-200">
                    F12
                  </kbd>{" "}
                  → <span className="text-zinc-900 dark:text-zinc-200">Application</span> →{" "}
                  <span className="text-zinc-900 dark:text-zinc-200">Cookies</span> →{" "}
                  <span className="text-zinc-900 dark:text-zinc-200">https://www.instagram.com</span>
                </li>
                <li>
                  Copy the value of <code className="font-semibold text-zinc-950 dark:text-white">sessionid</code> and paste it below
                </li>
              </ol>
            </div>

            <div className="relative">
              <input
                type={showSessionId ? "text" : "password"}
                value={sessionIdInput}
                onChange={(e) => setSessionIdInput(e.target.value)}
                placeholder="Paste sessionid value (e.g. 682910481%3A...)"
                className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-3.5 pr-9 font-mono-tabular text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-950 dark:border-white/15 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/50"
              />
              <button
                type="button"
                onClick={() => setShowSessionId((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                tabIndex={-1}
                title={showSessionId ? "Hide sessionid" : "Show sessionid"}
              >
                {showSessionId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {sessionFeedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  sessionFeedback.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                }`}
              >
                {sessionFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busySessionId || !sessionIdInput.trim()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {busySessionId ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Verifying &amp; Saving...</span>
                  </>
                ) : (
                  <>
                    <Cookie className="h-3.5 w-3.5" />
                    <span>Verify &amp; Save Session ID</span>
                  </>
                )}
              </button>

              {session?.session_file_exists && (
                <button
                  type="button"
                  onClick={onClearSession}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </form>

          {/* Collapsible Alternative Login Methods */}
          <div className="mt-4 border-t border-zinc-200 pt-3 dark:border-white/10">
            <button
              type="button"
              onClick={() => setShowAltLogins((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              <span>Alternative: ID/Password or Browser Window Login</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showAltLogins ? "rotate-180" : ""
                }`}
              />
            </button>

            {showAltLogins && (
              <div className="mt-3 space-y-3">
                <form
                  onSubmit={handleCredsSubmit}
                  className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-white/10 dark:bg-black"
                >
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-200">
                    Direct ID &amp; Password Login
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={igUser}
                      onChange={(e) => setIgUser(e.target.value)}
                      placeholder="Burner username or email"
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/15 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/40"
                    />
                    <div className="relative">
                      <input
                        type={showPass ? "text" : "password"}
                        value={igPass}
                        onChange={(e) => setIgPass(e.target.value)}
                        placeholder="Password (never saved)"
                        className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-3 pr-8 text-xs text-zinc-950 placeholder-zinc-400 outline-none focus:border-zinc-900 dark:border-white/15 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-500 dark:focus:border-white/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                        tabIndex={-1}
                      >
                        {showPass ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {credFeedback && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        credFeedback.ok
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {credFeedback.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      busyCreds || !igUser.trim() || !igPass || session?.login_in_progress
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {busyCreds ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Log In with ID &amp; Password</span>
                      </>
                    )}
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoginClick}
                    disabled={busyLogin || busyCreds || session?.login_in_progress}
                    className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:hover:bg-white/10"
                  >
                    {busyLogin || session?.login_in_progress ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Browser Open — Log In Now...</span>
                      </>
                    ) : (
                      <>
                        <Globe className="h-3.5 w-3.5" />
                        <span>Open Browser Window</span>
                      </>
                    )}
                  </button>

                  {session?.login_in_progress && (
                    <button
                      type="button"
                      onClick={onCancelLogin}
                      className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Theme + Post Limit + Whisper + Wi-Fi */}
        <div className="space-y-5">
          {/* Appearance (Light / Dark Monochrome Theme) */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
              Appearance (Black &amp; White Theme)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Switch between Dark (Black) and Light (White) monochrome modes.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSetTheme("dark")}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                  theme === "dark"
                    ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                    : "border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-zinc-300 dark:hover:border-white/30"
                }`}
              >
                <Moon className="h-4 w-4" />
                <div>
                  <p className="text-xs font-bold">Dark (Black)</p>
                  <p className="text-[11px] opacity-75">Pure obsidian mode</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSetTheme("light")}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                  theme === "light"
                    ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                    : "border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-zinc-300 dark:hover:border-white/30"
                }`}
              >
                <Sun className="h-4 w-4" />
                <div>
                  <p className="text-xs font-bold">Light (White)</p>
                  <p className="text-[11px] opacity-75">Crisp editorial mode</p>
                </div>
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
              Posts to Extract per Creator (Default)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Choose how many latest posts (Reels + Static + Carousels) to scrape per creator (1–200).
            </p>
            <form onSubmit={handleSavePostsLimit} className="mt-3 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={200}
                value={postsLimitInput}
                onChange={(e) => setPostsLimitInput(e.target.value)}
                className="w-28 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono-tabular text-sm font-bold text-zinc-950 outline-none focus:border-zinc-950 dark:border-white/15 dark:bg-black dark:text-white dark:focus:border-white/50"
              />
              <button
                type="submit"
                disabled={busyPostsLimit}
                className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {busyPostsLimit ? "Saving..." : "Save Limit"}
              </button>
              <div className="hidden gap-1 sm:flex">
                {[12, 24, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPostsLimitInput(String(preset))}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono-tabular text-[11px] text-zinc-700 hover:bg-zinc-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/10"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Offline AI Transcription (faster-whisper)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  100% free &amp; local CPU transcription. Temp audio is deleted immediately.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busyModel}
                onClick={() => handleModelSwitch("base")}
                className={`rounded-xl border p-3 text-left transition ${
                  settings?.whisper_model === "base"
                    ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                    : "border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-white dark:hover:border-white/25"
                }`}
              >
                <p className="text-xs font-bold">Base Model</p>
                <p className="mt-0.5 text-[11px] opacity-75">
                  Fastest (~145 MB) · Great for English
                </p>
              </button>

              <button
                type="button"
                disabled={busyModel}
                onClick={() => handleModelSwitch("small")}
                className={`rounded-xl border p-3 text-left transition ${
                  settings?.whisper_model === "small"
                    ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                    : "border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-white dark:hover:border-white/25"
                }`}
              >
                <p className="text-xs font-bold">Small Model</p>
                <p className="mt-0.5 text-[11px] opacity-75">
                  Higher accuracy (~465 MB) · CPU
                </p>
              </button>
            </div>

            <div className="mt-4 border-t border-zinc-200 pt-3.5 dark:border-white/10">
              <p className="text-xs font-bold text-zinc-900 dark:text-zinc-200">
                Script Output Language (No Urdu/Foreign Scripts)
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Strictly outputs only English, Hinglish, or Hindi (Devanagari).
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "english" as ScriptLanguage,
                      label: "English",
                      desc: "Clean English",
                    },
                    {
                      id: "hinglish" as ScriptLanguage,
                      label: "Hinglish",
                      desc: "Roman Hindi",
                    },
                    {
                      id: "hindi" as ScriptLanguage,
                      label: "Hindi",
                      desc: "Devanagari (हिंदी)",
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeScriptLanguage(opt.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      (settings?.script_language || "english") === opt.id
                        ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                        : "border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-zinc-400 dark:border-white/10 dark:bg-black dark:text-white dark:hover:border-white/25"
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="mt-0.5 text-[10px] opacity-75">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-950 dark:border-white/15 dark:bg-white/[0.05] dark:text-white">
                <Wifi className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Local Wi-Fi Network Access
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Open this address from your phone or tablet on the same Wi-Fi.
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono-tabular text-xs dark:border-white/10 dark:bg-black">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Dashboard URL:</span>
                <span className="font-semibold text-zinc-950 dark:text-white">
                  {settings?.frontend_network_url || "http://<LOCAL_IP>:3000"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Backend API:</span>
                <span className="text-zinc-700 dark:text-zinc-300">
                  {settings?.backend_network_url || "http://<LOCAL_IP>:8000"}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Sync Logs */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-zinc-950">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
              Automated &amp; Manual Sync Logs
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Next scheduled 24h auto-sync:{" "}
              {syncStatus?.next_scheduled_sync_at
                ? new Date(syncStatus.next_scheduled_sync_at).toLocaleString()
                : "Active"}
            </p>
          </div>
        </div>

        {!syncStatus || syncStatus.recent_logs.length === 0 ? (
          <p className="text-xs text-zinc-500">No sync runs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2.5">Started</th>
                  <th className="px-3 py-2.5">Trigger</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Creators</th>
                  <th className="px-3 py-2.5 text-right">Posts</th>
                  <th className="px-3 py-2.5 text-right">Viral</th>
                  <th className="px-3 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {syncStatus.recent_logs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-3 py-2 text-zinc-700 dark:text-zinc-300">
                      {new Date(log.started_at).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 capitalize text-zinc-700 dark:text-zinc-300">
                      {log.trigger_type}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.status === "completed"
                            ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                            : log.status === "failed"
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                            : "bg-zinc-200 text-zinc-800 dark:bg-white/15 dark:text-zinc-200"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono-tabular text-zinc-800 dark:text-zinc-200">
                      {log.creators_processed}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-tabular text-zinc-800 dark:text-zinc-200">
                      {log.reels_updated}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-tabular font-bold text-zinc-950 dark:text-white">
                      {log.viral_found}
                    </td>
                    <td
                      className="max-w-xs truncate px-3 py-2 text-zinc-500 dark:text-zinc-400"
                      title={log.error_message || ""}
                    >
                      {log.error_message || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
