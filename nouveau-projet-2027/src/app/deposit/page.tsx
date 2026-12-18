"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDownCircle,
  Copy,
  ImagePlus,
  X,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Coins,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";

type PaymentChannel = {
  id: number;
  code: string;
  name: string;
  channel_type: "faucetpay" | "crypto";
  network: string;
  wallet_or_email: string;
  account_label: string;
  min_deposit: number;
  vip_minimum_deposit: number | null;
  min_withdraw: number;
  deposit_enabled: boolean;
  withdraw_enabled: boolean;
};

const QUICK_AMOUNTS_USD = [5, 15, 35, 75, 150, 300];

function compressImageToDataUrl(
  file: File
): Promise<{ name: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire le fichier image."));
    reader.onload = () => {
      const src = String(reader.result || "");
      const img = new Image();
      img.onerror = () => reject(new Error("Fichier image invalide."));
      img.onload = () => {
        let { width, height } = img;
        const maxDim = 1100;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ name: file.name, dataUrl: src });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        resolve({ name: file.name, dataUrl: compressed });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export default function DepositPage() {
  return (
    <AppShell>
      <DepositContent />
    </AppShell>
  );
}

function DepositContent() {
  const { user, lang, t, showToast } = useAuth();
  const [channels, setChannels] = useState<PaymentChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [senderAddress, setSenderAddress] = useState("");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<{ name: string; dataUrl: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    fetch("/api/channels")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setChannels(data);
          const firstEnabled = data.find((c: PaymentChannel) => c.deposit_enabled);
          if (firstEnabled) {
            setSelectedId(firstEnabled.id);
            setAmount(firstEnabled.min_deposit.toFixed(2));
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const selectedChannel =
    channels.find((c) => c.id === selectedId && c.deposit_enabled) || null;
  const quickAmounts = selectedChannel
    ? [...new Set([selectedChannel.min_deposit, ...QUICK_AMOUNTS_USD])]
        .filter((value) => value >= selectedChannel.min_deposit)
        .sort((a, b) => a - b)
    : [];

  useEffect(() => {
    if (!selectedChannel || senderAddress) return;
    if (selectedChannel.channel_type === "faucetpay" && user?.faucetpay_email) {
      setSenderAddress(user.faucetpay_email);
    } else if (selectedChannel.channel_type === "crypto" && user?.crypto_wallet) {
      setSenderAddress(user.crypto_wallet);
    }
  }, [selectedChannel, user, senderAddress]);

  const copyValue = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(t("copied"), "success");
    } catch {
      showToast(val, "info");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Veuillez sélectionner une image (PNG, JPG ou WEBP).");
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setProof(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lecture de l’image."
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccess(false);

    if (!selectedChannel) {
      setErrorMsg("Veuillez choisir un mode de paiement.");
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < selectedChannel.min_deposit) {
      setErrorMsg(
        `Le montant minimum sur ${selectedChannel.name} est de ${formatUsd(
          selectedChannel.min_deposit
        )}.`
      );
      return;
    }

    if (!senderAddress.trim() || !reference.trim()) {
      setErrorMsg(
        "Veuillez renseigner votre adresse expéditrice / FaucetPay et le hash TXID / référence."
      );
      return;
    }

    if (!proof) {
      setErrorMsg(
        "Veuillez joindre la capture d’écran preuve de votre envoi Crypto ou FaucetPay."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "deposit",
          channel_id: selectedChannel.id,
          amount: numAmount,
          sender_address: senderAddress.trim(),
          reference: reference.trim(),
          proof_image_data: proof.dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur enregistrement dépôt.");
      }

      setSuccess(true);
      setReference("");
      setProof(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      showToast(t("depositSuccess"), "success");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de la déclaration."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1E1B4B] flex items-center gap-2">
          <ArrowDownCircle className="w-6 h-6 text-[#7C3AED]" />
          <span>{t("depositTitle")}</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">{t("depositSubtitle")}</p>
      </div>

      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            {t("depositMinNotice")}{" "}
            {selectedChannel && (
              <strong>
                {lang === "en" ? "Current minimum: " : "Minimum actuel : "}
                {formatUsd(selectedChannel.min_deposit)}.
              </strong>
            )}
          </span>
      </div>

      {/* Payment Channels Selector Cards */}
      {loading ? (
        <div className="grid sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white border border-[#DDD6FE] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {channels.map((ch) => {
            const isSelected = selectedChannel?.id === ch.id;
            const isFaucetPay = ch.channel_type === "faucetpay";
            return (
              <div
                key={ch.id}
                onClick={() => {
                  if (ch.deposit_enabled) {
                    setSelectedId(ch.id);
                    setAmount((previous) =>
                      Number(previous) >= ch.min_deposit
                        ? previous
                        : ch.min_deposit.toFixed(2)
                    );
                    setSenderAddress(
                      ch.channel_type === "faucetpay"
                        ? user?.faucetpay_email || ""
                        : user?.crypto_wallet || ""
                    );
                  }
                }}
                className={`rounded-2xl p-4 border-2 transition ${
                  !ch.deposit_enabled
                    ? "bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed"
                    : isSelected
                    ? "bg-white border-[#7C3AED] shadow-md ring-2 ring-[#7C3AED]/15 cursor-pointer"
                    : "bg-white border-[#DDD6FE] hover:border-[#7C3AED]/50 cursor-pointer"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isFaucetPay
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isFaucetPay ? (
                        <Zap className="w-4 h-4" />
                      ) : (
                        <Coins className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-extrabold text-xs sm:text-sm text-[#1E1B4B]">
                        {ch.name}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        {ch.network} · Min {formatUsd(ch.min_deposit)}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      !ch.deposit_enabled
                        ? "bg-slate-200 text-slate-600"
                        : isFaucetPay
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {!ch.deposit_enabled
                      ? t("unavailable")
                      : isFaucetPay
                      ? "FAUCETPAY"
                      : "CRYPTO"}
                  </span>
                </div>

                <div className="mt-3 p-2.5 rounded-xl bg-[#F5F3FF] border border-[#EDE9FE] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-[#1E1B4B] truncate">
                    {ch.wallet_or_email}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyValue(ch.wallet_or_email);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#DDD6FE] text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{t("copyNumber")}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Channel Instructions Card */}
      {selectedChannel && (
        <div className="rounded-3xl bg-[#1E1B4B] text-white p-5 sm:p-6 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-extrabold text-[#22D3EE]">
                {selectedChannel.channel_type === "faucetpay"
                  ? "COMPTE OFFICIEL FAUCETPAY"
                  : `ADRESSE CRYPTO OFFICIELLE · ${selectedChannel.network}`}
              </div>
              <div className="text-sm font-bold text-slate-200 mt-0.5">
                {selectedChannel.account_label}
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-emerald-300">
              Min : {formatUsd(selectedChannel.min_deposit)}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="font-mono font-bold text-xs sm:text-sm text-[#A5F3FC] break-all select-all">
              {selectedChannel.wallet_or_email}
            </span>
            <button
              type="button"
              onClick={() => copyValue(selectedChannel.wallet_or_email)}
              className="px-4 py-2 rounded-xl bg-[#22D3EE] hover:bg-amber-300 text-[#1E1B4B] text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copier l’adresse</span>
            </button>
          </div>
        </div>
      )}

      {/* Deposit Declaration Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-[#DDD6FE] p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            {t("amountLabel")}
          </label>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {quickAmounts.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer tabular-nums ${
                  Number(amount) === preset
                    ? "bg-[#1E1B4B] text-white border-[#1E1B4B]"
                    : "bg-[#F5F3FF] text-slate-700 border-[#DDD6FE] hover:bg-[#EDE9FE]"
                }`}
              >
                ${preset}
              </button>
            ))}
          </div>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-extrabold text-slate-500 text-sm">
              $
            </span>
            <input
              type="number"
              step="0.01"
              min={selectedChannel?.min_deposit ?? 0}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="15.00"
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t("senderAddressLabel")} *
            </label>
            <input
              type="text"
              required
              value={senderAddress}
              onChange={(e) => setSenderAddress(e.target.value)}
              placeholder={
                selectedChannel?.channel_type === "faucetpay"
                  ? "votre-email@faucetpay.io ou @pseudo"
                  : "Votre adresse Wallet expéditrice"
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t("referenceLabel")} *
            </label>
            <input
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={
                selectedChannel?.channel_type === "faucetpay"
                  ? "Ex: FP-TX-98472104"
                  : "Hash TXID (ex: 8f94c2e71a...)"
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
            />
          </div>
        </div>

        {/* Screenshot Proof Upload */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {lang === "en"
              ? "Transfer Screenshot Proof (Required) *"
              : "Capture d’écran preuve d’envoi Crypto / FaucetPay (obligatoire) *"}
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {proof ? (
            <div className="relative rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3 flex items-center gap-3">
              <img
                src={proof.dataUrl}
                alt="Preuve de dépôt"
                className="w-20 h-20 object-cover rounded-xl border border-[#DDD6FE] bg-white shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-emerald-900 truncate">
                  {proof.name}
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  {lang === "en"
                    ? "Screenshot ready to submit"
                    : "Capture prête à être envoyée"}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1.5 text-[11px] font-bold text-[#7C3AED] hover:underline cursor-pointer"
                >
                  {lang === "en" ? "Change image" : "Changer d’image"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProof(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-5 rounded-2xl border-2 border-dashed border-[#C4B5FD] hover:border-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE] transition flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center">
                <ImagePlus className="w-6 h-6" />
              </div>
              <div className="text-xs font-bold text-slate-800">
                {lang === "en"
                  ? "Click to upload your FaucetPay or Crypto transfer screenshot"
                  : "Cliquez pour ajouter la capture d’écran du transfert Crypto / FaucetPay"}
              </div>
              <div className="text-[11px] text-slate-500">
                PNG, JPG, WEBP · Vérifiée par l’administrateur avant crédit du solde $
              </div>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !selectedChannel?.deposit_enabled}
          className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm shadow transition disabled:opacity-60 cursor-pointer"
        >
          {submitting ? t("loading") : t("submitDeposit")}
        </button>

        {success && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{t("depositSuccess")}</span>
          </div>
        )}
      </form>
    </div>
  );
}
