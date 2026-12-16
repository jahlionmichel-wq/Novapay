"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Info,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd, TranslationKey } from "@/lib/i18n";

type VipPlan = {
  id: number;
  code: string;
  name: string;
  tranche: string;
  tranche_label_fr: string;
  tranche_label_en: string;
  price: number;
  daily_gain: number;
  per_task_gain: number;
  tasks_per_day: number;
  duration_days: number;
  badge: string;
};

const TRANCHE_FILTERS: { key: string; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "allTranches" },
  { key: "decouverte", labelKey: "trancheDecouverte" },
  { key: "croissance", labelKey: "trancheCroissance" },
  { key: "prestige", labelKey: "tranchePrestige" },
  { key: "sommet", labelKey: "trancheSommet" },
];

export default function PlansPage() {
  return (
    <AppShell>
      <PlansContent />
    </AppShell>
  );
}

function PlansContent() {
  const { user, lang, t, showToast, refreshUser } = useAuth();
  const router = useRouter();

  const [plans, setPlans] = useState<VipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTranche, setSelectedTranche] = useState("all");
  const [confirmPlan, setConfirmPlan] = useState<VipPlan | null>(null);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setPlans(d);
      })
      .catch(() => showToast("Erreur chargement des paliers VIP", "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  const visiblePlans =
    selectedTranche === "all"
      ? plans
      : plans.filter((p) => p.tranche === selectedTranche);

  const handleActivate = async () => {
    if (!confirmPlan) return;
    setActivating(true);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: confirmPlan.code }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur activation");
      }
      await refreshUser();
      showToast(
        lang === "en"
          ? `VIP Tier ${confirmPlan.code} activated!`
          : `Palier VIP ${confirmPlan.code} activé avec succès !`,
        "success"
      );
      setConfirmPlan(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur activation",
        "error"
      );
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-[#A78BFA]" />
            <span>{t("plansTitle")}</span>
          </h1>
          <p className="text-sm text-slate-300 mt-1">{t("plansSubtitle")}</p>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-[#0F1629]/90 border border-white/10 text-xs font-semibold text-slate-300 shrink-0">
          {t("availableBalance")} :{" "}
          <strong className="text-white text-sm tabular-nums">
            {formatUsd(user?.balance)}
          </strong>
        </div>
      </div>

      {/* Transparency Notice */}
      <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 flex items-start gap-3 leading-relaxed">
        <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <span>{t("transparencyNotice")}</span>
      </div>

      {/* Tranche Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {TRANCHE_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setSelectedTranche(f.key)}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition border cursor-pointer ${
              selectedTranche === f.key
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white border-transparent shadow-sm"
                : "bg-[#0F1629]/90 text-slate-200 border-white/10 hover:bg-white/15"
            }`}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-56 rounded-2xl bg-[#0F1629]/90 border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {visiblePlans.map((plan) => {
            const isCurrent = user?.active_plan_code === plan.code;
            const trancheLabel =
              lang === "en" ? plan.tranche_label_en : plan.tranche_label_fr;
            const canAfford = Number(user?.balance || 0) >= plan.price;

            return (
              <article
                key={plan.id}
                className={`rounded-2xl bg-[#0F1629]/90 p-5 border-2 transition flex flex-col justify-between ${
                  isCurrent
                    ? "border-[#A78BFA] shadow-md ring-2 ring-[#A78BFA]/25"
                    : "border-white/10 hover:border-amber-400/70 hover:shadow-sm"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-2xl font-extrabold text-lg flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? "bg-[#7C3AED] text-white"
                            : "bg-gradient-to-br from-[#7C3AED]/45 to-[#22D3EE]/35 text-white"
                        }`}
                      >
                        {plan.code}
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base text-white">
                          {plan.name}
                        </h3>
                        <p className="text-xs font-semibold text-slate-400">
                          {trancheLabel}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                        isCurrent
                          ? "bg-emerald-400/20 text-emerald-200"
                          : "bg-amber-400/20 text-amber-100"
                      }`}
                    >
                      {isCurrent ? t("currentPlan") : plan.badge || "VIP"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="rounded-xl bg-white/5 p-2.5 text-center border border-white/[0.06]">
                      <div className="text-[10px] font-bold text-slate-400">
                        {t("priceLabel")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-white mt-1 tabular-nums">
                        {formatUsd(plan.price)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-400/10 p-2.5 text-center border border-emerald-400/20">
                      <div className="text-[10px] font-bold text-emerald-300">
                        {t("dailyIndicative")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-emerald-200 mt-1 tabular-nums">
                        +{formatUsd(plan.daily_gain)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/5 p-2.5 text-center border border-white/[0.06]">
                      <div className="text-[10px] font-bold text-slate-400">
                        {t("cycleLabel")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-white mt-1">
                        {plan.duration_days} {t("days")}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-300 px-1">
                    <span className="flex items-center gap-1 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      {t("tasksPerDay")} ({formatUsd(plan.per_task_gain)} / tâche)
                    </span>
                    <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                      Total cycle : {formatUsd(plan.daily_gain * plan.duration_days)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06]">
                  {isCurrent ? (
                    <div className="w-full py-2.5 rounded-xl bg-emerald-400/10 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 border border-emerald-400/30">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t("currentPlan")}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmPlan(plan)}
                      className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        canAfford
                          ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:brightness-110 text-white shadow-sm"
                          : "bg-white/10 hover:bg-white/15 text-slate-200"
                      }`}
                    >
                      {user?.active_plan_code
                        ? t("upgradePlan")
                        : t("activatePlan")}{" "}
                      · {formatUsd(plan.price)}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirm Activation Modal */}
      {confirmPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0F1629]/90 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-white/10">
            <div className="flex items-center gap-2 text-white font-extrabold text-lg">
              <Info className="w-5 h-5 text-[#A78BFA]" />
              <span>{t("confirmPlanTitle")}</span>
            </div>

            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {t("confirmPlanBody")}
            </p>

            <div className="mt-4 p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Palier VIP</span>
                <strong className="text-white">
                  {confirmPlan.code} — {confirmPlan.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{t("priceLabel")}</span>
                <strong className="text-[#A78BFA] tabular-nums">
                  {formatUsd(confirmPlan.price)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{t("dailyIndicative")}</span>
                <strong className="text-emerald-300 tabular-nums">
                  +{formatUsd(confirmPlan.daily_gain)} / jour
                </strong>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-white/10">
                <span className="text-slate-400">{t("availableBalance")}</span>
                <strong className="tabular-nums text-white">
                  {formatUsd(user?.balance)}
                </strong>
              </div>
            </div>

            {Number(user?.balance || 0) < confirmPlan.price && (
              <div className="mt-3 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 flex items-center justify-between gap-2">
                <span>Solde insuffisant pour ce palier.</span>
                <button
                  type="button"
                  onClick={() => router.push("/deposit")}
                  className="font-extrabold text-[#A78BFA] underline shrink-0 cursor-pointer"
                >
                  Déposer $ →
                </button>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmPlan(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-bold transition cursor-pointer"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={
                  activating || Number(user?.balance || 0) < confirmPlan.price
                }
                onClick={handleActivate}
                className="flex-1 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {activating ? t("loading") : t("confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
