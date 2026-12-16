"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpCircle,
  Clock,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";

type PaymentChannel = {
  id: number;
  name: string;
  channel_type: "faucetpay" | "crypto";
  network: string;
  min_withdraw: number;
  withdraw_enabled: boolean;
};

export default function WithdrawPage() {
  return (
    <AppShell>
      <WithdrawContent />
    </AppShell>
  );
}

function WithdrawContent() {
  const { user, t, showToast, refreshUser } = useAuth();
  const router = useRouter();

  const [channels, setChannels] = useState<PaymentChannel[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [receiverAddress, setReceiverAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [success, setSuccess] = useState(false);

  const isEligible = Boolean(user?.active_plan_code);

  useEffect(() => {
    fetch("/api/channels")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setChannels(data);
          const first = data.find((c: PaymentChannel) => c.withdraw_enabled);
          if (first) setSelectedId(first.id);
        }
      })
      .catch(() => {});
  }, []);

  const selectedChannel =
    channels.find((c) => c.id === selectedId) || channels[0] || null;

  useEffect(() => {
    if (!selectedChannel) return;
    if (selectedChannel.channel_type === "faucetpay" && user?.faucetpay_email) {
      setReceiverAddress(user.faucetpay_email);
    } else if (selectedChannel.channel_type === "crypto" && user?.crypto_wallet) {
      setReceiverAddress(user.crypto_wallet);
    }
  }, [selectedChannel, user]);

  const rawAmount = Math.max(0, Number(amount || 0));
  const feeAmount = Number((rawAmount * 0.05).toFixed(2));
  const netAmount = Math.max(0, Number((rawAmount - feeAmount).toFixed(2)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccess(false);

    if (!isEligible) {
      setErrorMsg("Activez d’abord un plan VIP pour débloquer les retraits.");
      return;
    }
    if (!selectedChannel) {
      setErrorMsg("Veuillez sélectionner un canal de réception.");
      return;
    }
    if (rawAmount < selectedChannel.min_withdraw || rawAmount > 5000) {
      setErrorMsg(
        `Le retrait sur ${selectedChannel.name} doit être compris entre ${formatUsd(
          selectedChannel.min_withdraw
        )} et $5,000.00.`
      );
      return;
    }
    if (rawAmount > Number(user?.balance || 0)) {
      setErrorMsg("Solde disponible ($) insuffisant.");
      return;
    }
    if (!receiverAddress.trim()) {
      setErrorMsg(
        "Veuillez saisir votre adresse Crypto ou votre e-mail / pseudo FaucetPay."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "withdraw",
          channel_id: selectedChannel.id,
          amount: rawAmount,
          receiver_address: receiverAddress.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur lors du retrait.");
      }

      await refreshUser();
      setAmount("");
      setSuccess(true);
      showToast(t("withdrawSuccess"), "success");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors du retrait."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <ArrowUpCircle className="w-6 h-6 text-[#A78BFA]" />
          <span>{t("withdrawTitle")}</span>
        </h1>
        <p className="text-sm text-slate-300 mt-1">{t("withdrawSubtitle")}</p>
      </div>

      {/* Rules Notice */}
      <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 space-y-2 leading-relaxed">
        <p>{t("withdrawRulesNotice")}</p>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0F1629]/90 border border-amber-400/30 font-bold text-emerald-200">
          <Clock className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t("windowOpen")}</span>
        </div>
      </div>

      {/* Balance & Eligibility */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4">
          <div className="text-xs font-semibold text-slate-400">
            {t("availableBalance")}
          </div>
          <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
            {formatUsd(user?.balance)}
          </div>
        </div>

        <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-4 flex flex-col justify-between">
          <div className="text-xs font-semibold text-slate-400">
            {t("eligibilityLabel")}
          </div>
          <div
            className={`text-sm font-extrabold mt-1 flex items-center gap-1.5 ${
              isEligible ? "text-emerald-300" : "text-amber-300"
            }`}
          >
            {isEligible ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            <span>{t(isEligible ? "eligibleYes" : "eligibleNo")}</span>
          </div>
          {!isEligible && (
            <button
              type="button"
              onClick={() => router.push("/plans")}
              className="mt-2 self-start text-xs font-bold text-[#A78BFA] hover:underline cursor-pointer"
            >
              {t("navPlans")} →
            </button>
          )}
        </div>
      </div>

      {/* Withdraw Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#0F1629]/90 rounded-3xl border border-white/10 p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            {t("receiveChannel")}
          </label>
          <select
            value={selectedId ?? ""}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedId(id);
              const ch = channels.find((c) => c.id === id);
              if (ch?.channel_type === "faucetpay") {
                setReceiverAddress(user?.faucetpay_email || "");
              } else if (ch?.channel_type === "crypto") {
                setReceiverAddress(user?.crypto_wallet || "");
              }
            }}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          >
            {channels.map((ch) => (
              <option
                key={ch.id}
                value={ch.id}
                disabled={!ch.withdraw_enabled}
              >
                {ch.name} (Min {formatUsd(ch.min_withdraw)})
                {!ch.withdraw_enabled ? ` — ${t("unavailable")}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-slate-200">
              {t("amountLabel")} (Min{" "}
              {formatUsd(selectedChannel?.min_withdraw || 2)} – Max $5,000.00)
            </label>
            <button
              type="button"
              onClick={() =>
                setAmount(Number(user?.balance || 0).toFixed(2))
              }
              className="text-[11px] font-extrabold text-[#A78BFA] hover:underline cursor-pointer"
            >
              Tout retirer ({formatUsd(user?.balance)})
            </button>
          </div>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-extrabold text-slate-400 text-sm">
              $
            </span>
            <input
              type="number"
              step="0.01"
              min={selectedChannel?.min_withdraw || 2}
              max={5000}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10.00"
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
            />
          </div>
        </div>

        {/* Fee & Net Preview */}
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 grid sm:grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-slate-400 font-semibold">
              {t("feePreview")}
            </div>
            <div className="font-extrabold text-slate-100 mt-0.5 tabular-nums">
              {formatUsd(feeAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400 font-semibold">
              {t("netPreview")}
            </div>
            <div className="font-extrabold text-emerald-300 text-base mt-0.5 tabular-nums">
              {formatUsd(netAmount)}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            {t("receiveAddress")} *
          </label>
          <input
            type="text"
            required
            value={receiverAddress}
            onChange={(e) => setReceiverAddress(e.target.value)}
            placeholder={
              selectedChannel?.channel_type === "faucetpay"
                ? "votre-email@faucetpay.io ou @pseudo"
                : `Adresse ${selectedChannel?.network || "Wallet Crypto"}`
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-400/10 border border-rose-400/30 text-xs font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !isEligible}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:brightness-110 text-white font-bold text-sm shadow transition disabled:opacity-50 cursor-pointer"
        >
          {submitting ? t("loading") : t("submitWithdraw")}
        </button>

        {success && (
          <div className="p-4 rounded-2xl bg-emerald-400/10 border border-emerald-400/30 text-emerald-100 text-xs font-semibold flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{t("withdrawSuccess")}</span>
          </div>
        )}
      </form>
    </div>
  );
}
