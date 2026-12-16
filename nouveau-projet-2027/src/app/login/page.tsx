"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Coins,
  Zap,
} from "lucide-react";
import { useAuth, setStoredToken } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import type { SerializedUser } from "@/lib/auth";

type AuthPayload = Record<string, string>;
type LoginResponse = { user: SerializedUser; token?: string };

/** Thrown when the API could not be reached / answered by something else than the app. */
class TransportError extends Error {}

async function postAuth(payload: AuthPayload): Promise<LoginResponse> {
  let res: Response;
  try {
    res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new TransportError("fetch_failed");
  }

  const text = await res.text().catch(() => "");
  let data: { user?: SerializedUser; token?: string; error?: string } | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }

  if (res.ok && data && data.user) return data as LoginResponse;
  // Genuine application error (wrong password, duplicate e-mail, ...)
  if (data && typeof data.error === "string") throw new Error(data.error);
  // Gateway / proxy / HTML answer → use the navigation-based fallback
  throw new TransportError(`http_${res.status}`);
}

/** Classic form POST = page navigation, same path as loading the page itself. */
function submitViaForm(payload: AuthPayload) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/auth/form";
  form.style.display = "none";
  for (const [key, value] of Object.entries(payload)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

function destinationFor(user: SerializedUser, token?: string): string {
  const base = user.role === "admin" ? "/admin" : "/";
  return token ? `${base}?_t=${encodeURIComponent(token)}` : base;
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
  const fallbackTimer = useRef<number | null>(null);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const urlRef = url.searchParams.get("ref")?.trim().toUpperCase();
      const storedRef = (() => {
        try {
          return localStorage.getItem("ht_pending_ref") || "";
        } catch {
          return "";
        }
      })();
      const effectiveRef = urlRef || storedRef;
      if (effectiveRef) {
        setRefCode(effectiveRef);
        try {
          localStorage.setItem("ht_pending_ref", effectiveRef);
        } catch {}
      }
      if (urlRef) setTab("register");

      const err = url.searchParams.get("error");
      if (err) {
        setErrorMsg(err);
        url.searchParams.delete("error");
        try {
          window.history.replaceState(
            window.history.state,
            "",
            url.pathname + url.search + url.hash
          );
        } catch {}
      }
    } catch {}

    return () => {
      if (fallbackTimer.current) window.clearTimeout(fallbackTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.role === "admin" ? "/admin" : "/");
    }
  }, [loading, user, router]);

  const loginWith = async (payload: AuthPayload) => {
    setErrorMsg("");
    setInfoMsg("");
    setSubmitting(true);

    try {
      const data = await postAuth(payload);
      try {
        localStorage.removeItem("ht_pending_ref");
      } catch {}
      setStoredToken(data.token || null);
      setUser(data.user);
      // Full navigation carrying the token: the first render is already
      // authenticated even if cookies / storage are blocked.
      window.location.replace(destinationFor(data.user, data.token));
      return;
    } catch (err) {
      if (err instanceof TransportError) {
        setInfoMsg(
          lang === "en"
            ? "Connecting (compatibility mode)…"
            : "Connexion en cours (mode compatibilité)…"
        );
        submitViaForm(payload);
        fallbackTimer.current = window.setTimeout(() => {
          setInfoMsg("");
          setErrorMsg(
            lang === "en"
              ? "The server did not answer. Reload the preview and try again."
              : "Le serveur n’a pas répondu. Rechargez l’aperçu puis réessayez."
          );
          setSubmitting(false);
        }, 9000);
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur d’authentification."
      );
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "register") {
      await loginWith({
        action: "register",
        full_name: fullName.trim(),
        faucetpay_or_wallet: walletOrFp.trim(),
        email: email.trim().toLowerCase(),
        password,
        ref_code: refCode.trim().toUpperCase(),
        preferred_lang: lang,
      });
    } else {
      await loginWith({
        action: "login",
        email: email.trim().toLowerCase(),
        password,
      });
    }
  };


  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0B1020] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/35 focus:border-[#A78BFA] transition";

  const features = [
    {
      icon: Coins,
      title: lang === "en" ? "100% USD balance" : "Solde 100 % en dollars",
      desc:
        lang === "en"
          ? "Every gain, deposit and payout is tracked in $."
          : "Chaque gain, dépôt et retrait est suivi en $.",
    },
    {
      icon: Zap,
      title: lang === "en" ? "FaucetPay instant" : "FaucetPay instantané",
      desc:
        lang === "en"
          ? "USDT, TRX and LTC with zero network fees."
          : "USDT, TRX et LTC sans frais réseau.",
    },
    {
      icon: ShieldCheck,
      title: lang === "en" ? "Crypto payouts 24/7" : "Retraits Crypto 24h/24",
      desc:
        lang === "en"
          ? "TRC20 / BEP20 wallets, verified by the admin."
          : "Wallets TRC20 / BEP20, validés par l’administrateur.",
    },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="pointer-events-none absolute -top-32 -left-32 w-[32rem] h-[32rem] rounded-full bg-[#7C3AED]/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-[32rem] h-[32rem] rounded-full bg-[#22D3EE]/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-[1.05fr_1fr] gap-6 lg:gap-10 items-stretch">
        {/* Brand panel */}
        <section className="hidden lg:flex flex-col justify-between rounded-[2rem] border border-white/10 bg-[#0B1020]/60 backdrop-blur-xl p-9 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-[#7C3AED]/25 via-transparent to-[#22D3EE]/10 pointer-events-none" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <BrandLogo size={52} />
              <div>
                <div className="font-extrabold tracking-tight text-2xl leading-none">
                  NOVA <span className="text-gradient">PAY</span>
                </div>
                <div className="text-xs text-slate-400 mt-1.5 font-medium">
                  {t("brandSubtitle")}
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 mt-9 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#A5F3FC] text-[10px] font-extrabold tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t("secureSpace")}</span>
            </div>

            <h1 className="text-4xl font-extrabold mt-4 leading-[1.1] tracking-tight">
              {lang === "en" ? (
                <>
                  Your <span className="text-gradient">$ balance</span>, your
                  daily VIP earnings.
                </>
              ) : (
                <>
                  Votre <span className="text-gradient">solde en $</span>, vos
                  gains VIP quotidiens.
                </>
              )}
            </h1>
            <p className="text-sm text-slate-400 mt-4 leading-relaxed max-w-md">
              {t("welcomeSubtitle")}
            </p>

            <div className="mt-8 space-y-3">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.06]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#4F46E5] text-white flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{f.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{f.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative grid grid-cols-3 gap-3 mt-8">
            {[
              ["8", lang === "en" ? "VIP tiers" : "paliers VIP"],
              ["10", lang === "en" ? "tasks / day" : "tâches / jour"],
              ["3", lang === "en" ? "team levels" : "niveaux d’équipe"],
            ].map(([n, label]) => (
              <div
                key={label}
                className="rounded-2xl bg-[#06121F]/50 border border-white/[0.06] p-3 text-center"
              >
                <div className="text-2xl font-extrabold text-gradient tabular-nums">{n}</div>
                <div className="text-[11px] text-slate-400 font-semibold mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Form panel */}
        <section className="rounded-[2rem] border border-white/10 bg-[#0F1629]/85 backdrop-blur-xl shadow-2xl p-6 sm:p-8 flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <BrandLogo size={40} />
              <div>
                <div className="font-extrabold tracking-tight text-lg leading-none">
                  NOVA <span className="text-gradient">PAY</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">USD ($) · Crypto & FaucetPay</div>
              </div>
            </div>
            <div className="hidden lg:block">
              <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-slate-500">
                {tab === "register"
                  ? lang === "en" ? "New member" : "Nouveau membre"
                  : lang === "en" ? "Welcome back" : "Bon retour"}
              </div>
              <h2 className="text-xl font-extrabold text-white mt-1">
                {tab === "register" ? t("tabRegister") : t("tabLogin")}
              </h2>
            </div>

            <div className="flex items-center bg-white/5 rounded-full p-0.5 border border-white/10 shrink-0">
              {(["fr", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                    lang === code ? "bg-[#7C3AED] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:hidden mt-4 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/10 border border-emerald-400/30 text-emerald-200 text-[10px] font-extrabold">
              <Coins className="w-3 h-3 text-[#22D3EE]" />
              Solde 100% USD ($)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-amber-200 text-[10px] font-extrabold">
              FaucetPay Instant
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[10px] font-extrabold">
              USDT TRC20 / BEP20 · TRX · LTC
            </span>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#06121F]/60 border border-white/[0.06] mt-6 mb-5">
            {(["login", "register"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setErrorMsg("");
                }}
                className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                  tab === key
                    ? "bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-white shadow-lg"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {key === "login" ? t("tabLogin") : t("tabRegister")}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === "register" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">{t("fullName")}</label>
                  <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alexandre Moreau" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">{t("faucetpayOrWallet")}</label>
                  <input type="text" value={walletOrFp} onChange={(e) => setWalletOrFp(e.target.value)} placeholder="vous@faucetpay.io ou TQn9Y2khEs..." className={`${inputCls} font-mono`} />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">{t("email")}</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">{t("password")}</label>
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
            </div>

            {tab === "register" && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Code Parrainage (optionnel)</label>
                <input type="text" value={refCode} onChange={(e) => setRefCode(e.target.value.toUpperCase())} placeholder="Ex: NV-VIP777" className={`${inputCls} font-mono uppercase text-xs`} />
                <div className="mt-2 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 leading-relaxed">
                  {refCode ? (
                    <span className="font-bold">
                      <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-300" />
                      {t("refCaptured")} {refCode}
                    </span>
                  ) : (
                    t("noRefNeeded")
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-400/10 border border-rose-400/30 text-xs font-semibold text-rose-200">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-400/10 border border-emerald-400/30 text-xs font-semibold text-emerald-200">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] hover:from-[#6D28D9] hover:to-[#4338CA] text-white font-bold text-sm glow-violet flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <span>{submitting ? t("loading") : tab === "register" ? t("createAccount") : t("signIn")}</span>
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
                className="w-full py-1.5 text-xs font-semibold text-slate-500 hover:text-[#A78BFA] transition cursor-pointer"
              >
                {t("forgotPassword")}
              </button>
            )}
          </form>

        </section>
      </div>
    </div>
  );
}
