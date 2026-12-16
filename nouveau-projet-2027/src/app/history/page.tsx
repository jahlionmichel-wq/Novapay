"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd, TranslationKey } from "@/lib/i18n";

type TxItem = {
  id: number;
  type: "deposit" | "withdraw";
  channel_name: string;
  amount: number;
  fee: number;
  net_amount: number;
  sender_address: string | null;
  receiver_address: string | null;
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

const FILTERS: { key: string; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "filterAll" },
  { key: "deposits", labelKey: "filterDeposits" },
  { key: "withdraws", labelKey: "filterWithdraws" },
  { key: "tasks", labelKey: "filterTasks" },
  { key: "plans", labelKey: "filterPlans" },
];

export default function HistoryPage() {
  return (
    <AppShell>
      <HistoryContent />
    </AppShell>
  );
}

function HistoryContent() {
  const { t } = useAuth();
  const [txs, setTxs] = useState<TxItem[]>([]);
  const [ledger, setLedger] = useState<LedgerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetch("/api/transactions")
      .then((r) => r.json())
      .then((d) => {
        setTxs(d.transactions || []);
        setLedger(d.ledger || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visibleTxs =
    filter === "all"
      ? txs
      : filter === "deposits"
      ? txs.filter((x) => x.type === "deposit")
      : filter === "withdraws"
      ? txs.filter((x) => x.type === "withdraw")
      : [];

  const visibleLedger =
    filter === "all"
      ? ledger
      : filter === "tasks"
      ? ledger.filter((l) => l.category === "task")
      : filter === "plans"
      ? ledger.filter(
          (l) =>
            l.category === "plan" ||
            l.category === "referral" ||
            l.category === "admin"
        )
      : [];

  const isEmpty = visibleTxs.length === 0 && visibleLedger.length === 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Clock className="w-6 h-6 text-[#A78BFA]" />
          <span>{t("historyTitle")}</span>
        </h1>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
              filter === f.key
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white border-transparent shadow-sm"
                : "bg-[#0F1629]/90 text-slate-200 border-white/10 hover:bg-white/15"
            }`}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : isEmpty ? (
          <p className="text-sm text-slate-400 text-center py-8">
            {t("noHistory")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleTxs.map((item) => (
              <div
                key={`tx-${item.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">
                    {item.type === "deposit"
                      ? t("navDeposit")
                      : t("navWithdraw")}{" "}
                    · {item.channel_name}
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                    {new Date(item.created_at).toLocaleString("fr-FR")} ·{" "}
                    {item.type === "deposit"
                      ? `TXID: ${item.reference || "—"}`
                      : `Dest: ${item.receiver_address || "—"} (Net ${formatUsd(
                          item.net_amount
                        )})`}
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

            {visibleLedger.map((entry) => (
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
