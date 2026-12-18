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
  const { lang, t } = useAuth();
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
        <h1 className="text-2xl font-extrabold text-[#1E1B4B] flex items-center gap-2">
          <Clock className="w-6 h-6 text-[#7C3AED]" />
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
                ? "bg-[#1E1B4B] text-white border-[#1E1B4B] shadow-sm"
                : "bg-white text-slate-700 border-[#DDD6FE] hover:bg-[#EDE9FE]"
            }`}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : isEmpty ? (
          <p className="text-sm text-slate-500 text-center py-8">
            {t("noHistory")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleTxs.map((item) => (
              <div
                key={`tx-${item.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#EDE9FE] bg-[#FDFCFF]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#1E1B4B] truncate">
                    {item.type === "deposit"
                      ? t("navDeposit")
                      : t("navWithdraw")}{" "}
                    · {item.channel_name}
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                    {new Date(item.created_at).toLocaleString("fr-FR")} ·{" "}
                    {item.type === "deposit"
                      ? `TXID: ${item.reference || "—"}`
                      : `${lang === "en" ? "To" : "Dest"}: ${item.receiver_address || "—"} · ${
                          lang === "en" ? "Gross" : "Brut"
                        } ${formatUsd(item.amount)} · ${
                          lang === "en" ? "Fee" : "Frais"
                        } ${formatUsd(item.fee)} · ${
                          lang === "en" ? "Net received" : "Net reçu"
                        } ${formatUsd(item.net_amount)}`}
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

            {visibleLedger.map((entry) => (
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
