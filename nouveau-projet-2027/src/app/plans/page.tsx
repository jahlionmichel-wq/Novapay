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
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[30px] bg-[#11172A] text-white p-6 sm:p-8 shadow-[0_18px_50px_rgba(17,23,42,0.16)]">
        <div className="absolute -right-16 -top-28 w-72 h-72 rounded-full border border-cyan-300/15" />
        <div className="absolute right-10 -bottom-32 w-64 h-64 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="absolute right-[27%] top-7 w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.9)]" />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-cyan-200/20 bg-cyan-300/10 text-cyan-200 text-[10px] font-extrabold uppercase tracking-[0.18em]">
              <Sparkles className="w-3.5 h-3.5" />
              NOVA VIP · 8 GRADES
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3 flex items-center gap-2">
              <Award className="w-6 h-6 text-[#22D3EE]" />
              <span>{t("plansTitle")}</span>
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {t("plansSubtitle")}
            </p>
          </div>
          <div className="min-w-[210px] rounded-2xl bg-white/[0.07] border border-white/10 px-4 py-3 backdrop-blur-sm">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-400">
              {t("availableBalance")}
            </div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight text-white tabular-nums">
              {formatUsd(user?.balance)}
            </div>
            <div className="mt-1 text-[10px] text-cyan-200 font-semibold">
              {user?.active_plan_code ? `Actif · ${user.active_plan_code}` : "Choisis ton premier niveau"}
            </div>
          </div>
        </div>
      </section>

      {/* Transparency Notice */}
      <div className="p-4 rounded-2xl bg-white border border-violet-100 text-xs text-slate-700 flex items-start gap-3 leading-relaxed shadow-sm">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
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
                ? "bg-[#1E1B4B] text-white border-[#1E1B4B] shadow-sm"
                : "bg-white text-slate-700 border-[#DDD6FE] hover:bg-[#EDE9FE]"
            }`}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-56 rounded-2xl bg-white border border-[#DDD6FE] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visiblePlans.map((plan) => {
            const isCurrent = user?.active_plan_code === plan.code;
            const trancheLabel =
              lang === "en" ? plan.tranche_label_en : plan.tranche_label_fr;
            const canAfford = Number(user?.balance || 0) >= plan.price;

            return (
              <article
                key={plan.id}
                className={`group relative overflow-hidden rounded-[26px] bg-white p-5 sm:p-6 border transition-all duration-200 flex flex-col justify-between hover:-translate-y-1 hover:shadow-xl ${
                  isCurrent
                    ? "border-violet-400 shadow-lg shadow-violet-200/50 ring-2 ring-violet-500/15"
                    : "border-[#E4E9F3] hover:border-violet-300 shadow-[0_8px_28px_rgba(17,23,42,0.045)]"
                }`}
              >
                <div className={`absolute left-0 top-0 right-0 h-1 ${isCurrent ? "bg-gradient-to-r from-violet-600 via-cyan-400 to-violet-500" : "bg-gradient-to-r from-violet-200 via-cyan-100 to-transparent"}`} />
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-14 h-14 rounded-[18px] font-extrabold text-sm flex items-center justify-center shrink-0 transition ${
                          isCurrent
                            ? "bg-gradient-to-br from-[#7047EB] to-[#5430C8] text-white shadow-lg shadow-violet-300/50"
                            : "bg-[#F3F0FF] text-[#7047EB] border border-violet-100 group-hover:bg-[#E9E3FF]"
                        }`}
                      >
                        {plan.code}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-violet-500 mb-0.5">
                          NOVA VIP · {plan.code}
                        </div>
                        <h3 className="font-extrabold text-base sm:text-lg text-[#11172A] leading-tight">
                          {plan.name}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5">
                          {trancheLabel}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                        isCurrent
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {isCurrent ? t("currentPlan") : plan.badge || "VIP"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="rounded-xl bg-[#F5F3FF] p-2.5 text-center border border-[#EDE9FE]">
                      <div className="text-[10px] font-bold text-slate-500">
                        {t("priceLabel")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-[#1E1B4B] mt-1 tabular-nums">
                        {formatUsd(plan.price)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-50/70 p-2.5 text-center border border-emerald-100">
                      <div className="text-[10px] font-bold text-emerald-700">
                        {t("dailyIndicative")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-emerald-800 mt-1 tabular-nums">
                        +{formatUsd(plan.daily_gain)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-2.5 text-center border border-slate-100">
                      <div className="text-[10px] font-bold text-slate-500">
                        {t("cycleLabel")}
                      </div>
                      <div className="font-extrabold text-xs sm:text-sm text-[#1E1B4B] mt-1">
                        {plan.duration_days} {t("days")}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-600 px-1">
                    <span className="flex items-center gap-1 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      {t("tasksPerDay")} ({formatUsd(plan.per_task_gain)} / tâche)
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                      Total cycle : {formatUsd(plan.daily_gain * plan.duration_days)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EDE9FE]">
                  {isCurrent ? (
                    <div className="w-full py-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-1.5 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t("currentPlan")}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmPlan(plan)}
                      className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        canAfford
                          ? "bg-[#1E1B4B] hover:bg-[#312E81] text-white shadow-sm"
                          : "bg-[#EDE9FE] hover:bg-[#DDD6FE] text-slate-700"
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
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DDD6FE]">
            <div className="flex items-center gap-2 text-[#1E1B4B] font-extrabold text-lg">
              <Info className="w-5 h-5 text-[#7C3AED]" />
              <span>{t("confirmPlanTitle")}</span>
            </div>

            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {t("confirmPlanBody")}
            </p>

            <div className="mt-4 p-4 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Palier VIP</span>
                <strong className="text-[#1E1B4B]">
                  {confirmPlan.code} — {confirmPlan.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t("priceLabel")}</span>
                <strong className="text-[#7C3AED] tabular-nums">
                  {formatUsd(confirmPlan.price)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t("dailyIndicative")}</span>
                <strong className="text-emerald-700 tabular-nums">
                  +{formatUsd(confirmPlan.daily_gain)} / jour
                </strong>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#DDD6FE]">
                <span className="text-slate-500">{t("availableBalance")}</span>
                <strong className="tabular-nums text-[#1E1B4B]">
                  {formatUsd(user?.balance)}
                </strong>
              </div>
            </div>

            {Number(user?.balance || 0) < confirmPlan.price && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                <span>Solde insuffisant pour ce palier.</span>
                <button
                  type="button"
                  onClick={() => router.push("/deposit")}
                  className="font-extrabold text-[#7C3AED] underline shrink-0 cursor-pointer"
                >
                  Déposer $ →
                </button>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmPlan(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#EDE9FE] hover:bg-[#DDD6FE] text-slate-800 text-xs font-bold transition cursor-pointer"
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
