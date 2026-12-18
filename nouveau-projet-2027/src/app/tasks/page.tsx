"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Clock,
  CheckCircle2,
  Play,
  Lock,
  LayoutDashboard,
  ShieldCheck,
  Layers,
  Wallet,
  Coins,
  ArrowUpCircle,
  History,
  Users,
  UserCheck,
  Award,
  CalendarClock,
  CircleDollarSign,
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

const TASK_ICONS = [
  LayoutDashboard,
  ShieldCheck,
  Layers,
  Wallet,
  Coins,
  ArrowUpCircle,
  Clock,
  History,
  Users,
  UserCheck,
];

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
  const completionPercent = Math.min(100, completedCodes.length * 10);
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (ringCircumference * completionPercent) / 100;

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
    <div className="space-y-6">
      {/* Mission hero */}
      <section className="relative overflow-hidden rounded-[30px] bg-[#11172A] text-white shadow-[0_18px_50px_rgba(17,23,42,0.16)]">
        <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full border border-cyan-300/15" />
        <div className="absolute -left-20 -bottom-32 h-64 w-64 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="absolute right-[34%] top-8 h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.9)]" />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-300/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === "en" ? "Daily mission path" : "Parcours de missions du jour"}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t("tasksTitle")}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              {t("tasksSubtitle")}
            </p>
            {!hasPlan && (
              <button
                type="button"
                onClick={() => router.push("/plans")}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#22D3EE] px-4 py-2.5 text-xs font-extrabold text-[#11172A] transition hover:bg-cyan-200 cursor-pointer"
              >
                {t("navPlans")} →
              </button>
            )}
          </div>

          <div className="flex items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
                <circle cx="42" cy="42" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
                <circle
                  cx="42"
                  cy="42"
                  r={ringRadius}
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold tabular-nums">{completedCodes.length}/10</span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                  {completionPercent}%
                </span>
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                {t(allDone ? "nextCycleIn" : "cycleStatus")}
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-lg font-extrabold tabular-nums text-cyan-200">
                <CalendarClock className="h-4 w-4 shrink-0" />
                {hasPlan ? countdown : t("planRequired")}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {hasPlan
                  ? allDone
                    ? lang === "en"
                      ? "Daily cycle complete"
                      : "Cycle quotidien terminé"
                    : t("openNow")
                  : t("planRequired")}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        {/* Mission summary */}
        <aside className="rounded-[26px] border border-[#E4E9F3] bg-white p-5 shadow-[0_12px_34px_rgba(17,23,42,0.045)] xl:sticky xl:top-24">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#11172A]">
            <Award className="h-4 w-4 text-[#7047EB]" />
            {t("activePlanLabel")}
          </div>
          <div className="mt-2 text-lg font-extrabold text-[#11172A]">
            {currentPlan ? `${currentPlan.code} · ${currentPlan.name}` : t("none")}
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between rounded-2xl bg-[#F7F5FF] px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">{t("indicativeDaily")}</span>
              <span className="font-extrabold tabular-nums text-emerald-700">
                {currentPlan ? `+${formatUsd(currentPlan.daily_gain)}` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#F7F5FF] px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">{t("indicativePerTask")}</span>
              <span className="font-extrabold tabular-nums text-emerald-700">
                {currentPlan ? `+${formatUsd(currentPlan.per_task_gain)}` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#F7F5FF] px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">{t("dailyTasksCount")}</span>
              <span className="font-extrabold tabular-nums text-[#11172A]">{completedCodes.length}/10</span>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{lang === "en" ? "Mission progress" : "Progression des missions"}</span>
              <span className="tabular-nums">{completionPercent}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7047EB] to-[#22D3EE] transition-all duration-500"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-violet-100 bg-violet-50/60 p-3 text-[11px] leading-relaxed text-slate-600">
            <CircleDollarSign className="mt-0.5 h-4 w-4 shrink-0 text-[#7047EB]" />
            <span>
              {lang === "en"
                ? "Each completed mission credits the reward shown on its card to your main balance."
                : "Chaque mission terminée crédite la récompense affichée sur sa carte à ton solde principal."}
            </span>
          </div>
        </aside>

        {/* Mission path */}
        <section className="rounded-[26px] border border-[#E4E9F3] bg-white p-4 shadow-[0_12px_34px_rgba(17,23,42,0.045)] sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3 px-1">
            <div>
              <h2 className="text-base font-extrabold text-[#11172A]">
                {lang === "en" ? "Today’s missions" : "Missions du jour"}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === "en"
                  ? "Complete a mission, wait for the 5-second check, then collect the reward."
                  : "Termine une mission, attends la vérification de 5 secondes, puis récupère la récompense."}
              </p>
            </div>
            <span className="hidden rounded-full bg-[#F1EDFF] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#7047EB] sm:block">
              10 missions
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : (
            <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-px before:bg-gradient-to-b before:from-violet-200 before:via-cyan-200 before:to-transparent sm:before:left-[31px]">
              {DAILY_TASKS.map((task, idx) => {
                const label = lang === "en" ? task.en : task.fr;
                const isDone = completedCodes.includes(task.code);
                const isRunning = activeTaskCode === task.code;
                const isLocked = !hasPlan || allDone || isDone;
                const TaskIcon = TASK_ICONS[idx] || Sparkles;

                return (
                  <li
                    key={task.code}
                    className={`relative grid gap-3 rounded-[22px] border p-4 transition-all sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:items-center sm:p-5 ${
                      isDone
                        ? "border-emerald-200 bg-emerald-50/40"
                        : isRunning
                        ? "border-violet-400 bg-violet-50/50 shadow-lg shadow-violet-100"
                        : "border-[#E8EDF5] bg-[#FCFDFF] hover:border-violet-200 hover:shadow-md"
                    } ${hasPlan ? "" : "opacity-80"}`}
                  >
                    <div className="flex items-center gap-3 sm:block">
                      <div
                        className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-sm sm:h-14 sm:w-14 ${
                          isDone
                            ? "border-emerald-200 bg-emerald-500 text-white"
                            : isRunning
                            ? "border-violet-300 bg-[#7047EB] text-white"
                            : "border-violet-100 bg-white text-[#7047EB]"
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-6 w-6" />
                        ) : (
                          <TaskIcon className="h-6 w-6" />
                        )}
                      </div>
                      <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400 sm:mt-2 sm:text-center">
                        {String(idx + 1).padStart(2, "0")}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold leading-snug text-[#11172A] sm:text-base">
                          {label}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                            isDone
                              ? "bg-emerald-100 text-emerald-800"
                              : hasPlan
                              ? "bg-violet-100 text-[#7047EB]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {t(isDone ? "doneLabel" : hasPlan ? "todoLabel" : "lockedLabel")}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {currentPlan && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-extrabold tabular-nums text-emerald-700">
                            +{formatUsd(currentPlan.per_task_gain)}
                          </span>
                        )}
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          {task.code}
                        </span>
                      </div>

                      {isRunning && (
                        <div className="mt-4">
                          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#7047EB]">
                            <span>{t("validating")}</span>
                            <span className="tabular-nums">{progress}%</span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-violet-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#7047EB] via-[#22D3EE] to-emerald-400 transition-all duration-100"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {!hasPlan && (
                        <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          <Lock className="h-3.5 w-3.5" />
                          <span>{t("planRequired")}</span>
                        </div>
                      )}
                    </div>

                    <div className="sm:w-36">
                      {!isLocked && !isRunning && (
                        <button
                          type="button"
                          disabled={Boolean(activeTaskCode)}
                          onClick={() => startTask(task.code, label)}
                          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#11172A] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#242c43] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          <Play className="h-4 w-4" />
                          <span>{t("validateTask")}</span>
                        </button>
                      )}
                      {isDone && (
                        <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" />
                          {t("doneLabel")}
                        </div>
                      )}
                      {isRunning && (
                        <div className="flex items-center justify-center gap-2 rounded-2xl bg-violet-100 px-4 py-3 text-xs font-extrabold text-[#7047EB]">
                          <Clock className="h-4 w-4 animate-pulse" />
                          {progress}%
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
