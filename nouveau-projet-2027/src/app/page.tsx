"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Layers,
  CheckCircle2,
  Clock,
  Fingerprint,
  Copy,
  Users,
  ChevronRight,
  ArrowDownCircle,
  ArrowUpCircle,
  Award,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SupportCard } from "@/components/SupportCard";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";

type TxItem = {
  id: number;
  type: "deposit" | "withdraw";
  channel_name: string;
  amount: number;
  net_amount: number;
  reference: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

type LedgerItem = {
  id: number;
  category: string;
  direction: "credit" | "debit";
  amount: number;
  description: string;
  created_at: string;
};

export default function HomePage() {
  return (
    <AppShell>
      <HomeContent />
    </AppShell>
  );
}

function HomeContent() {
  const { user, t, showToast } = useAuth();
  const router = useRouter();

  const [todayTasks, setTodayTasks] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [recentTx, setRecentTx] = useState<TxItem[]>([]);
  const [recentLedger, setRecentLedger] = useState<LedgerItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    let mounted = true;
    Promise.all([
      fetch("/api/tasks").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/transactions").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([tasksData, txData]) => {
        if (!mounted) return;
        if (tasksData) {
          setTodayTasks(Number(tasksData.count || 0));
        }
        if (txData) {
          const txs: TxItem[] = txData.transactions || [];
          const ledgers: LedgerItem[] = txData.ledger || [];
          setPendingCount(txs.filter((x) => x.status === "pending").length);
          setRecentTx(txs.slice(0, 3));
          setRecentLedger(ledgers.slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingData(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const inviteUrl = user?.member_code
    ? `${origin}/login?ref=${encodeURIComponent(user.member_code)}`
    : "";

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(t("copied"), "success");
    } catch {
      showToast(val, "info");
    }
  };

  return (
    <div className="space-y-5">
      {/* Wallet hero card */}
      <div className="rounded-[1.75rem] border border-white/10 bg-[#0F1629]/80 backdrop-blur-xl p-6 sm:p-8 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#7C3AED]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 w-64 h-64 rounded-full bg-[#22D3EE]/15 blur-3xl" />

        <div className="relative z-10 grid lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {t("hello")}, {user?.full_name}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE]/30 text-[#A5F3FC] text-[11px] font-extrabold">
                <Award className="w-3.5 h-3.5" />
                {user?.active_plan_code
                  ? `VIP ${user.active_plan_code}`
                  : "Membre Standard"}
              </span>
            </div>

            <div className="mt-5 text-[11px] uppercase tracking-[0.2em] font-bold text-slate-500">
              {t("availableBalance")}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gradient tabular-nums">
                {formatUsd(user?.balance)}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                USD · Crypto & FaucetPay
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-lg">
              {user?.active_plan_code
                ? t("withdrawUnlockedHint")
                : t("unlockWithdrawHint")}
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
            {user?.role === "admin" && (
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="px-4 py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#67E8F9] text-[#06121F] text-xs font-extrabold flex items-center justify-center gap-1.5 glow-cyan transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Panneau Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push("/deposit")}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] hover:from-[#6D28D9] hover:to-[#4338CA] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 glow-violet transition cursor-pointer"
            >
              <ArrowDownCircle className="w-4 h-4" />
              <span>{t("navDeposit")} $</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/withdraw")}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>{t("navWithdraw")} $</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>{t("availableBalance")}</span>
            <Wallet className="w-4 h-4 text-[#A78BFA]" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-2 tabular-nums">
            {formatUsd(user?.balance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
            {user?.active_plan_code
              ? t("withdrawUnlockedHint")
              : t("unlockWithdrawHint")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/plans")}
          className="text-left bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4 hover:border-amber-500/50 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>{t("activePlan")}</span>
            <Layers className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-2">
            {user?.active_plan_code
              ? `VIP ${user.active_plan_code}`
              : t("none")}
          </div>
          <p className="text-[11px] text-amber-300 font-semibold mt-1">
            {user?.active_plan_price
              ? formatUsd(user.active_plan_price)
              : t("navPlans")}{" "}
            →
          </p>
        </button>

        <button
          type="button"
          onClick={() => router.push("/tasks")}
          className="text-left bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4 hover:border-emerald-500/50 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>{t("dailyTasksCount")}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-2 tabular-nums">
            {loadingData ? "—" : `${todayTasks}/10`}
          </div>
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-emerald-400 rounded-full transition-all"
              style={{ width: `${Math.min(100, todayTasks * 10)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => router.push("/history")}
          className="text-left bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4 hover:border-white/30 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
            <span>{t("pendingRequests")}</span>
            <Clock className="w-4 h-4 text-slate-300" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-2 tabular-nums">
            {loadingData ? "—" : pendingCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {t("seeAllHistory")} →
          </p>
        </button>
      </div>

      {/* Member ID & Team Referral Link */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-100 font-bold text-sm">
              <Fingerprint className="w-4 h-4 text-[#A78BFA]" />
              <span>{t("memberIdTitle")}</span>
            </div>
            <div className="mt-3 p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
              <span className="font-mono font-extrabold text-lg text-white tracking-wider">
                {user?.member_code || "—"}
              </span>
              <button
                type="button"
                onClick={() => user?.member_code && copyText(user.member_code)}
                className="px-3 py-1.5 rounded-lg bg-[#0F1629]/90 border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t("copyNumber")}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => router.push("/plans")}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white text-xs font-bold hover:brightness-110 transition cursor-pointer"
            >
              {t("navPlans")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/tasks")}
              className="px-3.5 py-2 rounded-xl bg-white/10 text-slate-100 text-xs font-bold hover:bg-white/15 transition cursor-pointer"
            >
              {t("navTasks")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/profile")}
              className="px-3.5 py-2 rounded-xl bg-white/10 text-slate-100 text-xs font-bold hover:bg-white/15 transition cursor-pointer"
            >
              {t("navProfile")}
            </button>
          </div>
        </div>

        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-100 font-bold text-sm">
              <Users className="w-4 h-4 text-[#A78BFA]" />
              <span>{t("inviteLinkTitle")}</span>
            </div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              {t("inviteLinkDesc")}
            </p>
            <div className="mt-3 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs font-mono text-[#C4B5FD] break-all">
              {inviteUrl || "—"}
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => inviteUrl && copyText(inviteUrl)}
              className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#5B21B6] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t("copyLink")}</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/team")}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <span>{t("viewTeam")}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Official Support */}
      <SupportCard />

      {/* Recent Activity */}
      <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-extrabold text-base text-white">
            {t("recentActivity")}
          </h2>
          <button
            type="button"
            onClick={() => router.push("/history")}
            className="text-xs font-bold text-[#A78BFA] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>{t("seeAllHistory")}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingData ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 rounded-xl bg-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : recentTx.length === 0 && recentLedger.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">
            {t("noHistory")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {recentTx.map((item) => (
              <div
                key={`tx-${item.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white flex items-center gap-2 truncate">
                    <span>
                      {item.type === "deposit"
                        ? t("navDeposit")
                        : t("navWithdraw")}{" "}
                      · {item.channel_name}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate font-mono">
                    {new Date(item.created_at).toLocaleString("fr-FR")} · Réf:{" "}
                    {item.reference || "—"}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-sm tabular-nums text-white">
                    {formatUsd(item.amount)}
                  </div>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.status === "approved"
                        ? "bg-emerald-400/20 text-emerald-200"
                        : item.status === "rejected"
                        ? "bg-rose-400/20 text-rose-200"
                        : "bg-amber-400/20 text-amber-200"
                    }`}
                  >
                    {item.status === "approved"
                      ? t("statusApproved")
                      : item.status === "rejected"
                      ? t("statusRejected")
                      : t("statusPending")}
                  </span>
                </div>
              </div>
            ))}

            {recentLedger.map((entry) => (
              <div
                key={`lg-${entry.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/[0.06] bg-[#0F1629]/90"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">
                    {entry.description}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {new Date(entry.created_at).toLocaleString("fr-FR")}
                  </div>
                </div>
                <div
                  className={`font-extrabold text-sm tabular-nums shrink-0 ${
                    entry.direction === "credit"
                      ? "text-emerald-300"
                      : "text-rose-300"
                  }`}
                >
                  {entry.direction === "credit" ? "+" : "-"}
                  {formatUsd(entry.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
