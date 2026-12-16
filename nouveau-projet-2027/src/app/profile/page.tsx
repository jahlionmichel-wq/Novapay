"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserCircle2,
  Award,
  Globe,
  Save,
  LogOut,
  KeyRound,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SupportCard } from "@/components/SupportCard";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";

export default function ProfilePage() {
  return (
    <AppShell>
      <ProfileContent />
    </AppShell>
  );
}

function ProfileContent() {
  const { user, lang, setLang, t, showToast, refreshUser, signOut } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [faucetpayEmail, setFaucetpayEmail] = useState("");
  const [cryptoWallet, setCryptoWallet] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setFaucetpayEmail(user.faucetpay_email || "");
      setCryptoWallet(user.crypto_wallet || "");
      setTelegramHandle(user.telegram_handle || "");
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast("Veuillez saisir votre nom complet.", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          faucetpay_email: faucetpayEmail.trim(),
          crypto_wallet: cryptoWallet.trim(),
          telegram_handle: telegramHandle.trim(),
          preferred_lang: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur sauvegarde");
      await refreshUser();
      showToast(t("profileSaved"), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur sauvegarde",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast("Le mot de passe doit contenir au moins 6 caractères.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Les deux mots de passe ne correspondent pas.", "error");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur modification");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Mot de passe mis à jour avec succès.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur mot de passe",
        "error"
      );
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <UserCircle2 className="w-6 h-6 text-[#A78BFA]" />
          <span>{t("profileTitle")}</span>
        </h1>
      </div>

      {/* Identity Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#4338CA] to-[#6D28D9] text-white p-6 flex items-center gap-4 shadow-md">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#A78BFA] to-[#22D3EE] flex items-center justify-center text-2xl font-extrabold shrink-0">
          {(user?.full_name || "H").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold text-lg truncate">
            {user?.full_name}
          </div>
          <div className="text-xs text-slate-300 font-mono">
            {user?.member_code} · {user?.email}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#22D3EE] text-[#06121F] text-[11px] font-extrabold">
              <Award className="w-3.5 h-3.5" />
              {user?.active_plan_code
                ? `VIP ${user.active_plan_code}`
                : t("none")}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold tabular-nums">
              {formatUsd(user?.balance)}
            </span>
          </div>
        </div>
      </div>

      {/* Language Switcher */}
      <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-[#A78BFA]" />
          <div>
            <div className="font-bold text-sm text-white">
              {t("languagePref")}
            </div>
            <div className="text-xs text-slate-400">Français / English</div>
          </div>
        </div>

        <div className="flex bg-white/10 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setLang("fr")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              lang === "fr"
                ? "bg-[#0F1629]/90 text-white shadow-xs"
                : "text-slate-300"
            }`}
          >
            Français
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              lang === "en"
                ? "bg-[#0F1629]/90 text-white shadow-xs"
                : "text-slate-300"
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Profile & Wallets Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5 sm:p-6 space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            {t("email")}
          </label>
          <input
            type="email"
            disabled
            value={user?.email || ""}
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/5 text-sm text-slate-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            {t("fullName")}
          </label>
          <input
            type="text"
            required
            maxLength={80}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            E-mail ou Pseudo FaucetPay par défaut
          </label>
          <input
            type="text"
            maxLength={120}
            value={faucetpayEmail}
            onChange={(e) => setFaucetpayEmail(e.target.value)}
            placeholder="votre-email@faucetpay.io"
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            Adresse Wallet Crypto (USDT TRC20 / BEP20) par défaut
          </label>
          <input
            type="text"
            maxLength={140}
            value={cryptoWallet}
            onChange={(e) => setCryptoWallet(e.target.value)}
            placeholder="TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-200 mb-1.5">
            Contact Telegram / WhatsApp (optionnel)
          </label>
          <input
            type="text"
            maxLength={80}
            value={telegramHandle}
            onChange={(e) => setTelegramHandle(e.target.value)}
            placeholder="@votre_telegram"
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? t("loading") : t("saveProfile")}</span>
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5 sm:p-6 space-y-3.5"
      >
        <div className="flex items-center gap-2 font-extrabold text-sm text-white">
          <KeyRound className="w-4 h-4 text-[#A78BFA]" />
          <span>Modifier mon mot de passe</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nouveau mot de passe"
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-xs sm:text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirmer le mot de passe"
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-xs sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={savingPwd}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:brightness-110 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
        >
          {savingPwd ? t("loading") : "Mettre à jour mon mot de passe"}
        </button>
      </form>

      <SupportCard />

      <button
        type="button"
        onClick={async () => {
          await signOut();
          router.replace("/login");
        }}
        className="w-full py-3 rounded-2xl border border-rose-400/30 bg-rose-400/10 hover:bg-rose-400/20 text-rose-300 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>{t("signOut")}</span>
      </button>
    </div>
  );
}
