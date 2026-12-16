"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Clock,
  CheckCircle2,
  Play,
  Lock,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { DAILY_TASKS, formatUsd } from "@/lib/i18n";

type VipPlan = {
  code: string;
  name: string;
  daily_gain: number;
  per_task_gain: number;
};

function getNextUtcMidnightCountdown(): string {
  const now = new Date();
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const s = String(diffSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export default function TasksPage() {
  return (
    <AppShell>
      <TasksContent />
    </AppShell>
  );
}

function TasksContent() {
  const { user, lang, t, showToast, refreshUser } = useAuth();
  const router = useRouter();

  const [completedCodes, setCompletedCodes] = useState<string[]>([]);
  const [plans, setPlans] = useState<VipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTaskCode, setActiveTaskCode] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [tasksRes, plansRes] = await Promise.all([
        fetch("/api/tasks", { cache: "no-store" }),
        fetch("/api/plans", { cache: "no-store" }),
      ]);
      if (tasksRes.ok) {
        const td = await tasksRes.json();
        setCompletedCodes(td.completed_codes || []);
      }
      if (plansRes.ok) {
        const pd = await plansRes.json();
        if (Array.isArray(pd)) setPlans(pd);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    setCountdown(getNextUtcMidnightCountdown());
    const timer = setInterval(
      () => setCountdown(getNextUtcMidnightCountdown()),
      1000
    );
    return () => clearInterval(timer);
  }, [loadData]);

  const currentPlan =
    plans.find((p) => p.code === user?.active_plan_code) || null;
  const hasPlan = Boolean(user?.active_plan_code);
  const allDone = completedCodes.length >= 10;

  const startTask = (code: string, label: string) => {
    if (!hasPlan) {
      showToast(t("planRequired"), "error");
      return;
    }
    if (activeTaskCode || completedCodes.includes(code) || allDone) return;

    setActiveTaskCode(code);
    setProgress(0);

    const startTime = Date.now();
    const durationMs = 5000;

    const interval = setInterval(async () => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);

      if (elapsed >= durationMs) {
        clearInterval(interval);
        try {
          const res = await fetch("/api/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ task_code: code, task_label: label }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Erreur validation");
          }
          await Promise.all([loadData(), refreshUser()]);
          showToast(
            lang === "en"
              ? `Task validated: +${formatUsd(data.credited)} credited!`
              : `Tâche validée : +${formatUsd(data.credited)} ajoutés au solde $ !`,
            "success"
          );
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Erreur validation",
            "error"
          );
        } finally {
          setActiveTaskCode(null);
          setProgress(0);
        }
      }
    }, 100);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#4338CA] via-[#6D28D9] to-[#0E7490] text-white p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#22D3EE]">
              <Sparkles className="w-4 h-4" />
              <span>{completedCodes.length}/10 · Cycle UTC ($)</span>
            </div>
            <h1 className="text-2xl font-extrabold mt-1">{t("tasksTitle")}</h1>
            <p className="text-xs sm:text-sm text-slate-200/90 mt-1 max-w-2xl">
              {t("tasksSubtitle")}
            </p>
          </div>

          {!hasPlan && (
            <button
              type="button"
              onClick={() => router.push("/plans")}
              className="px-4 py-2.5 rounded-xl bg-[#22D3EE] text-[#06121F] text-xs font-extrabold hover:bg-[#67E8F9] transition shrink-0 cursor-pointer"
            >
              {t("navPlans")} →
            </button>
          )}
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4">
          <div className="text-xs text-slate-400 font-semibold">
            {t("activePlanLabel")}
          </div>
          <div className="text-lg font-extrabold text-white mt-1">
            {currentPlan
              ? `${currentPlan.code} · ${currentPlan.name}`
              : t("none")}
          </div>
        </div>

        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4">
          <div className="text-xs text-slate-400 font-semibold">
            {t("indicativeDaily")}
          </div>
          <div className="text-lg font-extrabold text-emerald-300 mt-1 tabular-nums">
            {currentPlan ? `+${formatUsd(currentPlan.daily_gain)}` : "—"}
          </div>
        </div>

        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4">
          <div className="text-xs text-slate-400 font-semibold">
            {t("indicativePerTask")}
          </div>
          <div className="text-lg font-extrabold text-emerald-300 mt-1 tabular-nums">
            {currentPlan ? `+${formatUsd(currentPlan.per_task_gain)}` : "—"}
          </div>
        </div>

        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4">
          <div className="text-xs text-slate-400 font-semibold">
            {t(allDone ? "nextCycleIn" : "cycleStatus")}
          </div>
          <div className="text-base font-extrabold text-[#A78BFA] mt-1 tabular-nums flex items-center gap-1.5">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              {hasPlan
                ? allDone
                  ? countdown
                  : `${t("openNow")} (${countdown})`
                : t("planRequired")}
            </span>
          </div>
        </div>
      </div>

      {/* Tasks List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-[#0F1629]/90 border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3.5">
          {DAILY_TASKS.map((task, idx) => {
            const label = lang === "en" ? task.en : task.fr;
            const isDone = completedCodes.includes(task.code);
            const isRunning = activeTaskCode === task.code;
            const isLocked = !hasPlan || allDone || isDone;

            return (
              <div
                key={task.code}
                className={`rounded-2xl bg-[#0F1629]/90 border p-4 transition ${
                  isDone
                    ? "border-emerald-400/30 bg-emerald-400/10"
                    : isRunning
                    ? "border-[#A78BFA] shadow-md"
                    : "border-white/10"
                } ${hasPlan ? "" : "opacity-75"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                        isDone
                          ? "bg-emerald-400/20 text-emerald-200"
                          : "bg-white/5 text-white border border-white/10"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-white leading-snug">
                        {label}
                      </h3>
                      {currentPlan && (
                        <span className="inline-block mt-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-400/10 border border-emerald-400/20 px-2 py-0.5 rounded-lg tabular-nums">
                          +{formatUsd(currentPlan.per_task_gain)}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                      isDone
                        ? "bg-emerald-400/20 text-emerald-200"
                        : hasPlan
                        ? "bg-amber-400/20 text-amber-100"
                        : "bg-white/10 text-slate-400"
                    }`}
                  >
                    {t(isDone ? "doneLabel" : hasPlan ? "todoLabel" : "lockedLabel")}
                  </span>
                </div>

                {isRunning && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-bold text-[#A78BFA] mb-1">
                      <span>{t("validating")}</span>
                      <span className="tabular-nums">{progress}%</span>
                    </div>
                    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#A78BFA] to-[#22D3EE] transition-all duration-100"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {!isLocked && !isRunning && (
                  <button
                    type="button"
                    disabled={Boolean(activeTaskCode)}
                    onClick={() => startTask(task.code, label)}
                    className="mt-3 w-full py-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t("validateTask")}</span>
                  </button>
                )}

                {!hasPlan && (
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t("planRequired")}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
