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
  fee: number;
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
  const { user, lang, t, showToast } = useAuth();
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
      {/* Hero Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1E1B4B] via-[#3730A3] to-[#4C1D95] text-white p-6 sm:p-7 shadow-md relative overflow-hidden">
        <div className="absolute right-[-30px] bottom-[-40px] w-48 h-48 rounded-full bg-[#22D3EE]/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22D3EE] text-[#1E1B4B] text-[11px] font-extrabold">
                <Award className="w-3.5 h-3.5" />
                {user?.active_plan_code
                  ? `VIP ${user.active_plan_code}`
                  : "Membre Standard"}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-emerald-200">
                Crypto & FaucetPay (USD $)
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight">
              {t("hello")}, {user?.full_name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/85 mt-1">
              {t("brandSubtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user?.role === "admin" && (
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="px-4 py-2.5 rounded-xl bg-[#22D3EE] hover:bg-amber-300 text-[#1E1B4B] text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Panneau Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push("/deposit")}
              className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#5B21B6] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <ArrowDownCircle className="w-4 h-4" />
              <span>{t("navDeposit")} $</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/withdraw")}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>{t("navWithdraw")} $</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{t("availableBalance")}</span>
            <Wallet className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] mt-2 tabular-nums">
            {formatUsd(user?.balance)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
            {user?.active_plan_code
              ? t("withdrawUnlockedHint")
              : t("unlockWithdrawHint")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/plans")}
          className="text-left bg-white rounded-2xl border border-[#DDD6FE] p-4 hover:border-amber-500/50 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{t("activePlan")}</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] mt-2">
            {user?.active_plan_code
              ? `VIP ${user.active_plan_code}`
              : t("none")}
          </div>
          <p className="text-[11px] text-amber-700 font-semibold mt-1">
            {user?.active_plan_price
              ? formatUsd(user.active_plan_price)
              : t("navPlans")}{" "}
            →
          </p>
        </button>

        <button
          type="button"
          onClick={() => router.push("/tasks")}
          className="text-left bg-white rounded-2xl border border-[#DDD6FE] p-4 hover:border-emerald-500/50 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{t("dailyTasksCount")}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] mt-2 tabular-nums">
            {loadingData ? "—" : `${todayTasks}/10`}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${Math.min(100, todayTasks * 10)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => router.push("/history")}
          className="text-left bg-white rounded-2xl border border-[#DDD6FE] p-4 hover:border-slate-400 hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{t("pendingRequests")}</span>
            <Clock className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] mt-2 tabular-nums">
            {loadingData ? "—" : pendingCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {t("seeAllHistory")} →
          </p>
        </button>
      </div>

      {/* Member ID & Team Referral Link */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
              <Fingerprint className="w-4 h-4 text-[#7C3AED]" />
              <span>{t("memberIdTitle")}</span>
            </div>
            <div className="mt-3 p-3.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-between">
              <span className="font-mono font-extrabold text-lg text-[#1E1B4B] tracking-wider">
                {user?.member_code || "—"}
              </span>
              <button
                type="button"
                onClick={() => user?.member_code && copyText(user.member_code)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#DDD6FE] text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t("copyNumber")}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-[#EDE9FE] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => router.push("/plans")}
              className="px-3.5 py-2 rounded-xl bg-[#1E1B4B] text-white text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
            >
              {t("navPlans")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/tasks")}
              className="px-3.5 py-2 rounded-xl bg-[#EDE9FE] text-slate-800 text-xs font-bold hover:bg-[#DDD6FE] transition cursor-pointer"
            >
              {t("navTasks")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/profile")}
              className="px-3.5 py-2 rounded-xl bg-[#EDE9FE] text-slate-800 text-xs font-bold hover:bg-[#DDD6FE] transition cursor-pointer"
            >
              {t("navProfile")}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
              <Users className="w-4 h-4 text-[#7C3AED]" />
              <span>{t("inviteLinkTitle")}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {t("inviteLinkDesc")}
            </p>
            <div className="mt-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs font-mono text-[#4C1D95] break-all">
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
              className="px-4 py-2 rounded-xl bg-[#EDE9FE] hover:bg-[#DDD6FE] text-slate-800 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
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
      <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-extrabold text-base text-[#1E1B4B]">
            {t("recentActivity")}
          </h2>
          <button
            type="button"
            onClick={() => router.push("/history")}
            className="text-xs font-bold text-[#7C3AED] hover:underline flex items-center gap-0.5 cursor-pointer"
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
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : recentTx.length === 0 && recentLedger.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            {t("noHistory")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {recentTx.map((item) => (
              <div
                key={`tx-${item.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#EDE9FE] bg-[#FDFCFF]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#1E1B4B] flex items-center gap-2 truncate">
                    <span>
                      {item.type === "deposit"
                        ? t("navDeposit")
                        : t("navWithdraw")}{" "}
                      · {item.channel_name}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate font-mono">
                    {new Date(item.created_at).toLocaleString("fr-FR")}
                    {item.type === "withdraw"
                      ? ` · ${lang === "en" ? "Gross" : "Brut"} ${formatUsd(item.amount)} · ${
                          lang === "en" ? "Fee" : "Frais"
                        } ${formatUsd(item.fee)} · ${
                          lang === "en" ? "Net received" : "Net reçu"
                        } ${formatUsd(item.net_amount)}`
                      : ` · Réf: ${item.reference || "—"}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-sm tabular-nums text-[#1E1B4B]">
                    {formatUsd(
                      item.type === "withdraw" ? item.net_amount : item.amount
                    )}
                  </div>
                  {item.type === "withdraw" && (
                    <div className="text-[10px] text-slate-500 font-semibold">
                      {lang === "en" ? "Net received" : "Net reçu"}
                    </div>
                  )}
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : item.status === "rejected"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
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
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#EDE9FE] bg-white"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#1E1B4B] truncate">
                    {entry.description}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {new Date(entry.created_at).toLocaleString("fr-FR")}
                  </div>
                </div>
                <div
                  className={`font-extrabold text-sm tabular-nums shrink-0 ${
                    entry.direction === "credit"
                      ? "text-emerald-700"
                      : "text-rose-700"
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
