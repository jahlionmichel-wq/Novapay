"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Coins,
} from "lucide-react";
import { useAuth, setStoredToken } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";


type ApiResult = { ok: boolean; status: number; data: any };

async function postAuth(payload: Record<string, unknown>): Promise<ApiResult> {
  let res: Response;
  try {
    res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Impossible de joindre le serveur. Rechargez l’aperçu puis réessayez."
    );
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok && (!data || !data.error)) {
    throw new Error(
      res.status === 403
        ? "Accès au serveur refusé (403). Rechargez l’aperçu puis réessayez."
        : `Erreur serveur (${res.status}). Rechargez l’aperçu puis réessayez.`
    );
  }
  if (!data) {
    throw new Error("Réponse invalide du serveur. Rechargez l’aperçu.");
  }
  return { ok: res.ok, status: res.status, data };
}

export default function LoginPage() {
  const { user, loading, lang, setLang, t, setUser } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [walletOrFp, setWalletOrFp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [refCode, setRefCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRef = params.get("ref")?.trim().toUpperCase();
      const storedRef = localStorage.getItem("ht_pending_ref") || "";
      const effectiveRef = urlRef || storedRef;
      if (effectiveRef) {
        setRefCode(effectiveRef);
        localStorage.setItem("ht_pending_ref", effectiveRef);
      }
      if (urlRef) {
        setTab("register");
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.role === "admin" ? "/admin" : "/");
    }
  }, [loading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setSubmitting(true);

    try {
      const payload =
        tab === "register"
          ? {
              action: "register",
              full_name: fullName.trim(),
              faucetpay_or_wallet: walletOrFp.trim(),
              email: email.trim().toLowerCase(),
              password,
              ref_code: refCode.trim().toUpperCase(),
              preferred_lang: lang,
            }
          : {
              action: "login",
              email: email.trim().toLowerCase(),
              password,
            };

      const { ok, data } = await postAuth(payload);
      if (!ok) {
        throw new Error(data.error || "Erreur d’authentification.");
      }

      try {
        localStorage.removeItem("ht_pending_ref");
      } catch {}

      setStoredToken(data.token || null);
      setUser(data.user);
      router.replace(data.user?.role === "admin" ? "/admin" : "/");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur d’authentification."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FC] relative overflow-hidden flex items-center justify-center p-3 sm:p-6 lg:p-8">
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-violet-300/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-cyan-200/50 blur-3xl" />

      <div className="relative z-10 w-full max-w-[1120px] grid lg:grid-cols-[0.95fr_1.05fr] bg-white rounded-[30px] shadow-[0_30px_100px_rgba(17,23,42,0.16)] border border-white overflow-hidden">
        {/* NOVA introduction panel */}
        <div className="bg-gradient-to-br from-[#11172A] via-[#242443] to-[#5033B7] p-6 sm:p-8 lg:p-10 text-white relative overflow-hidden lg:min-h-[700px] flex flex-col">
          <div className="absolute right-[-40px] top-[-40px] w-40 h-40 rounded-full border border-amber-300/20" />
          <div className="absolute right-[-18px] top-[-18px] w-24 h-24 rounded-full border border-amber-300/15" />

          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-3">
              <BrandLogo size={44} />
              <div>
                <div className="font-extrabold tracking-tight text-xl leading-none">
                  NOVA <span className="text-[#22D3EE]">PAY</span>
                </div>
                <div className="text-[11px] text-slate-300 mt-1 font-medium">
                  USD ($) · Crypto & FaucetPay
                </div>
              </div>
            </div>

            <div className="flex items-center bg-white/10 rounded-full p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => setLang("fr")}
                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                  lang === "fr" ? "bg-[#7C3AED] text-white" : "text-slate-300"
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                  lang === "en" ? "bg-[#7C3AED] text-white" : "text-slate-300"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 mt-5 px-3 py-1 rounded-full bg-white/12 text-[#A5F3FC] text-[10px] font-extrabold tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t("secureSpace")}</span>
          </div>

          <h1 className="text-2xl font-extrabold mt-3 leading-tight">
            {t("welcomeTitle")}
          </h1>
          <p className="text-xs text-slate-200/90 mt-1.5 leading-relaxed">
            {t("welcomeSubtitle")}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 mt-4">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[10px] font-extrabold">
              <Coins className="w-3 h-3 text-[#22D3EE]" />
              Solde 100% USD ($)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-amber-200 text-[10px] font-extrabold">
              FaucetPay Instant
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-slate-200 text-[10px] font-extrabold">
              USDT TRC20 / BEP20 · TRX · LTC
            </span>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7">
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EDE9FE] mb-5">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setErrorMsg("");
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                tab === "login"
                  ? "bg-white text-[#1E1B4B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("tabLogin")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setErrorMsg("");
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                tab === "register"
                  ? "bg-white text-[#1E1B4B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("tabRegister")}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === "register" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t("fullName")}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alexandre Moreau"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40 focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t("faucetpayOrWallet")}
                  </label>
                  <input
                    type="text"
                    value={walletOrFp}
                    onChange={(e) => setWalletOrFp(e.target.value)}
                    placeholder="vous@faucetpay.io ou TQn9Y2khEs..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40 focus:border-[#7C3AED]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("email")}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40 focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("password")}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40 focus:border-[#7C3AED]"
              />
            </div>

            {tab === "register" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Code Parrainage (optionnel)
                </label>
                <input
                  type="text"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  placeholder="Ex: NV-VIP777"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/40"
                />
                <div className="mt-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  {refCode ? (
                    <span className="font-bold">
                      <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-600" />
                      {t("refCaptured")} {refCode}
                    </span>
                  ) : (
                    t("noRefNeeded")
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#5B21B6] hover:to-[#4C1D95] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <span>
                {submitting
                  ? t("loading")
                  : tab === "register"
                  ? t("createAccount")
                  : t("signIn")}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {tab === "login" && (
              <button
                type="button"
                onClick={() =>
                  setInfoMsg(
                    lang === "en"
                      ? "Contact official support on Telegram/WhatsApp to reset your password."
                      : "Contactez le support officiel Telegram / WhatsApp pour réinitialiser votre accès."
                  )
                }
                className="w-full py-1.5 text-xs font-semibold text-slate-500 hover:text-[#7C3AED] transition cursor-pointer"
              >
                {t("forgotPassword")}
              </button>
            )}
          </form>


        </div>
      </div>
    </div>
  );
}
