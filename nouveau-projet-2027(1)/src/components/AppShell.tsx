"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Layers,
  CheckCircle2,
  ArrowDownCircle,
  ArrowUpCircle,
  Users,
  Clock,
  UserCircle2,
  ShieldCheck,
  LogOut,
  Ban,
  Wallet,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import { SupportCard } from "@/components/SupportCard";
import { formatUsd } from "@/lib/i18n";

function getUtcTimeStr() {
  return new Date().toISOString().slice(11, 16) + " UTC";
}

export function AppShell({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading, lang, setLang, t, signOut, toast } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [utcClock, setUtcClock] = useState<string>("");

  useEffect(() => {
    setUtcClock(getUtcTimeStr());
    const timer = setInterval(() => setUtcClock(getUtcTimeStr()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      const search = typeof window !== "undefined" ? window.location.search : "";
      router.replace(`/login${search}`);
    } else if (!loading && user && adminOnly && user.role !== "admin") {
      router.replace("/");
    }
  }, [loading, user, adminOnly, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F3F6FC] gap-3">
        <BrandLogo size={52} />
        <p className="text-sm font-semibold text-slate-600 animate-pulse">
          {t("loading")}
        </p>
      </div>
    );
  }

  if (user.is_banned && user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#11172A] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-[28px] p-6 sm:p-7 shadow-2xl border border-white/20 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <Ban className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#11172A] mt-4">
            {lang === "en" ? "Account Suspended" : "Compte suspendu"}
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {user.ban_reason ||
              (lang === "en"
                ? "Your NOVA PAY account has been suspended by the administrator."
                : "Votre compte NOVA PAY a été suspendu par l’administrateur.")}
          </p>
          <SupportCard compact />
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
            className="mt-5 w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t("signOut")}</span>
          </button>
        </div>
      </div>
    );
  }

  if (adminOnly && user.role !== "admin") return null;

  const isAdmin = user.role === "admin";
  const baseNav = [
    { href: "/", label: t("navHome"), icon: Home },
    { href: "/plans", label: t("navPlans"), icon: Layers },
    { href: "/tasks", label: t("navTasks"), icon: CheckCircle2 },
    { href: "/deposit", label: t("navDeposit"), icon: ArrowDownCircle },
    { href: "/withdraw", label: t("navWithdraw"), icon: ArrowUpCircle },
    { href: "/team", label: t("navTeam"), icon: Users },
    { href: "/history", label: t("navHistory"), icon: Clock },
    { href: "/profile", label: t("navProfile"), icon: UserCircle2 },
  ];
  const navItems = isAdmin
    ? [{ href: "/admin", label: t("navAdmin"), icon: ShieldCheck }, ...baseNav]
    : baseNav;

  const mobileNavItems = isAdmin
    ? [
        { href: "/admin", label: t("navAdmin"), icon: ShieldCheck },
        { href: "/", label: t("navHome"), icon: Home },
        { href: "/plans", label: t("navPlans"), icon: Layers },
        { href: "/tasks", label: t("navTasks"), icon: CheckCircle2 },
        { href: "/deposit", label: t("navDeposit"), icon: ArrowDownCircle },
        { href: "/withdraw", label: t("navWithdraw"), icon: ArrowUpCircle },
        { href: "/profile", label: t("navProfile"), icon: UserCircle2 },
      ]
    : [
        { href: "/", label: t("navHome"), icon: Home },
        { href: "/plans", label: t("navPlans"), icon: Layers },
        { href: "/tasks", label: t("navTasks"), icon: CheckCircle2 },
        { href: "/deposit", label: t("navDeposit"), icon: ArrowDownCircle },
        { href: "/withdraw", label: t("navWithdraw"), icon: ArrowUpCircle },
        { href: "/team", label: t("navTeam"), icon: Users },
        { href: "/profile", label: t("navProfile"), icon: UserCircle2 },
      ];

  const activeLabel =
    navItems.find((item) => item.href === pathname)?.label || "NOVA PAY";
  const initials = user.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-[#F3F6FC] text-slate-900">
      {/* Soft interface lighting; content and features are unchanged. */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-56 right-[8%] w-[520px] h-[520px] rounded-full bg-violet-300/15 blur-3xl" />
        <div className="absolute bottom-[-260px] left-[28%] w-[560px] h-[560px] rounded-full bg-cyan-200/15 blur-3xl" />
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-[264px] flex-col bg-[#11172A] text-white px-4 py-5 shadow-[18px_0_50px_rgba(15,23,42,0.12)]">
        <Link href="/" className="flex items-center gap-3 px-2 py-1">
          <BrandLogo size={42} />
          <div className="min-w-0">
            <div className="font-extrabold tracking-tight text-lg leading-none">
              NOVA <span className="text-[#22D3EE]">PAY</span>
            </div>
            <div className="text-[10px] text-slate-400 font-semibold mt-1">
              MEMBER FINANCE HUB
            </div>
          </div>
        </Link>

        <div className="mt-7 rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.03] p-4 relative overflow-hidden">
          <div className="absolute right-[-15px] top-[-16px] w-20 h-20 rounded-full border border-cyan-300/20" />
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.16em] font-extrabold text-slate-400">
              {t("availableBalance")}
            </span>
            <Wallet className="w-4 h-4 text-[#22D3EE]" />
          </div>
          <div className="relative mt-2 text-2xl font-extrabold tracking-tight tabular-nums">
            {formatUsd(user.balance)}
          </div>
          <div className="relative flex items-center gap-1.5 mt-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] text-slate-300 font-semibold">
              {user.active_plan_code
                ? `VIP ${user.active_plan_code} · ${t("activePlan")}`
                : "Crypto & FaucetPay · USD"}
            </span>
          </div>
        </div>

        <div className="mt-7 mb-2 px-3 text-[10px] uppercase tracking-[0.18em] font-extrabold text-slate-500">
          {isAdmin ? "WORKSPACE ADMIN" : "ESPACE MEMBRE"}
        </div>
        <nav className="flex-1 overflow-y-auto no-scrollbar space-y-1 pr-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            const isAdminItem = item.href === "/admin";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 px-3 py-3 rounded-xl text-[13px] font-bold transition-all ${
                  active
                    ? "bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-lg shadow-violet-950/30"
                    : isAdminItem
                    ? "text-cyan-200 border border-cyan-300/15 bg-cyan-300/[0.06] hover:bg-cyan-300/10"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.07]"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#22D3EE]" />
                )}
                <Icon className={`w-[18px] h-[18px] ${active ? "text-cyan-200" : ""}`} />
                <span className="flex-1">{item.label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 text-white/60" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 rounded-2xl bg-white/[0.055] border border-white/10 p-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-[#11172A] flex items-center justify-center text-xs font-extrabold shrink-0">
              {initials || "N"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-white truncate">
                {user.full_name}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {user.email}
              </div>
            </div>
          </div>
          <Link
            href="/profile"
            className="mt-3 flex items-center justify-between text-[10px] text-slate-400 hover:text-cyan-200 transition"
          >
            <span className="font-mono">{user.member_code}</span>
            <span className="inline-flex items-center gap-1 font-bold">
              {t("navProfile")} <ChevronRight className="w-3 h-3" />
            </span>
          </Link>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-rose-200 hover:bg-rose-500/10 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          {t("signOut")}
        </button>
      </aside>

      {/* Main application column */}
      <div className="relative z-10 min-h-screen lg:pl-[264px] flex flex-col">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-[#E4E9F3]">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 xl:px-9 h-[72px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/" className="lg:hidden flex items-center gap-2 shrink-0">
                <BrandLogo size={34} />
                <span className="font-extrabold tracking-tight text-sm">
                  NOVA <span className="text-[#7047EB]">PAY</span>
                </span>
              </Link>
              <div className="hidden lg:block min-w-0">
                <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-[0.15em]">
                  NOVA PAY <span className="mx-1.5 text-slate-300">/</span>
                  {isAdmin ? "ADMIN SPACE" : "MEMBER SPACE"}
                </div>
                <div className="text-sm font-extrabold text-[#11172A] mt-0.5 truncate">
                  {activeLabel}
                </div>
              </div>
              <div className="lg:hidden px-2.5 py-1 rounded-full bg-[#F1EDFF] text-[#7047EB] text-[10px] font-extrabold truncate max-w-[90px]">
                {user.active_plan_code || "MEMBER"}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-500 font-bold px-3 py-2 rounded-xl bg-[#F6F8FC] border border-[#E8EDF5]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{utcClock || "UTC"}</span>
              </div>
              <Link
                href="/deposit"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#11172A] text-white hover:bg-[#242c43] transition shadow-sm"
              >
                <Wallet className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span className="text-xs font-extrabold tabular-nums">
                  {formatUsd(user.balance)}
                </span>
              </Link>
              <div className="flex items-center bg-[#F1F3F8] rounded-xl p-0.5 border border-[#E5E9F1]">
                <button
                  type="button"
                  onClick={() => setLang("fr")}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                    lang === "fr" ? "bg-white text-[#7047EB] shadow-sm" : "text-slate-500"
                  }`}
                >
                  FR
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                    lang === "en" ? "bg-white text-[#7047EB] shadow-sm" : "text-slate-500"
                  }`}
                >
                  EN
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title={t("signOut")}
                className="lg:hidden p-2 rounded-xl bg-[#F1F3F8] border border-[#E5E9F1] text-slate-600 hover:text-rose-600 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 xl:px-9 py-6 sm:py-8 pb-28 lg:pb-10">
          {children}
        </main>

        {/* Compact floating navigation on phones */}
        <nav className="lg:hidden fixed bottom-3 inset-x-3 z-30 bg-[#11172A]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_16px_45px_rgba(17,23,42,0.28)]">
          <div className="flex items-center justify-around px-1.5 py-2">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-1 px-1.5 py-1 rounded-xl min-w-[42px] transition ${
                    active ? "text-[#22D3EE]" : "text-slate-400"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="text-[9px] font-bold truncate max-w-[52px]">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[92vw]">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
              toast.kind === "error"
                ? "bg-rose-700 text-white border-rose-600"
                : toast.kind === "info"
                ? "bg-[#11172A] text-white border-slate-700"
                : "bg-emerald-700 text-white border-emerald-600"
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
