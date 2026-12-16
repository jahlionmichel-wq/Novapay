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
  Menu,
  X,
  Sparkles,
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
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setUtcClock(getUtcTimeStr());
    const timer = setInterval(() => setUtcClock(getUtcTimeStr()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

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
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="absolute inset-0 rounded-3xl bg-[#7C3AED]/40 blur-2xl" />
          <BrandLogo size={60} />
        </div>
        <p className="text-sm font-semibold text-slate-400 animate-pulse">
          {t("loading")}
        </p>
      </div>
    );
  }

  if (user.is_banned && user.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#0F1629]/90 border border-white/10 p-6 sm:p-7 shadow-2xl text-center backdrop-blur-xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-400/15 text-rose-300 flex items-center justify-center mx-auto border border-rose-400/30">
            <Ban className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-white mt-4">
            {lang === "en" ? "Account Suspended" : "Compte suspendu"}
          </h1>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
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
            className="mt-5 w-full py-2.5 rounded-xl bg-rose-400/10 hover:bg-rose-400/20 border border-rose-400/30 text-rose-200 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t("signOut")}</span>
          </button>
        </div>
      </div>
    );
  }

  if (adminOnly && user.role !== "admin") {
    return null;
  }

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
  const adminItem = { href: "/admin", label: t("navAdmin"), icon: ShieldCheck };
  const navItems = isAdmin ? [adminItem, ...baseNav] : baseNav;

  const mobileNavItems = isAdmin
    ? [adminItem, baseNav[0], baseNav[1], baseNav[3], baseNav[4]]
    : [baseNav[0], baseNav[1], baseNav[2], baseNav[3], baseNav[4]];

  const pageTitle =
    navItems.find((item) => item.href === pathname)?.label || "NOVA PAY";

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  const initial = (user.full_name || "N").slice(0, 1).toUpperCase();

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        const isAdmItem = item.href === "/admin";
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition border ${
              active
                ? isAdmItem
                  ? "bg-[#22D3EE]/15 text-[#A5F3FC] border-[#22D3EE]/30"
                  : "bg-gradient-to-r from-[#7C3AED]/35 to-[#4F46E5]/15 text-white border-[#A78BFA]/30"
                : isAdmItem
                ? "text-[#67E8F9] border-transparent hover:bg-[#22D3EE]/10"
                : "text-slate-400 border-transparent hover:text-white hover:bg-white/5"
            }`}
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                active
                  ? isAdmItem
                    ? "bg-[#22D3EE] text-[#06121F]"
                    : "bg-[#7C3AED] text-white"
                  : "bg-white/5 text-slate-400 group-hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span className="truncate">{item.label}</span>
            {active && (
              <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#22D3EE]" />
            )}
          </Link>
        );
      })}
    </>
  );

  const BalanceCard = () => (
    <div className="rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#6D28D9] to-[#4F46E5] p-4 text-white glow-violet relative overflow-hidden">
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
      <div className="flex items-center justify-between text-[11px] font-bold text-violet-100/90">
        <span className="flex items-center gap-1.5">
          <Wallet className="w-3.5 h-3.5" />
          {t("availableBalance")}
        </span>
        {user.active_plan_code && (
          <span className="px-1.5 py-0.5 rounded-md bg-[#22D3EE] text-[#06121F] text-[10px] font-extrabold">
            {user.active_plan_code}
          </span>
        )}
      </div>
      <div className="text-2xl font-extrabold tabular-nums mt-1.5 tracking-tight">
        {formatUsd(user.balance)}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Link
          href="/deposit"
          className="py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-center text-[11px] font-extrabold transition"
        >
          + {t("navDeposit")}
        </Link>
        <Link
          href="/withdraw"
          className="py-1.5 rounded-lg bg-[#06121F]/40 hover:bg-[#06121F]/60 text-center text-[11px] font-extrabold transition"
        >
          {t("navWithdraw")}
        </Link>
      </div>
    </div>
  );

  const LangSwitch = () => (
    <div className="flex items-center bg-white/5 rounded-full p-0.5 border border-white/10">
      {(["fr", "en"] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          className={`px-2 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
            lang === code
              ? "bg-[#7C3AED] text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-white/[0.06] bg-[#0B1020]/80 backdrop-blur-xl z-40">
        <Link
          href="/"
          className="h-16 flex items-center gap-3 px-5 border-b border-white/[0.06]"
        >
          <BrandLogo size={38} />
          <div>
            <div className="font-extrabold tracking-tight text-base leading-none">
              NOVA <span className="text-gradient">PAY</span>
            </div>
            <div className="text-[10px] text-slate-500 font-semibold mt-1">
              Crypto & FaucetPay · USD
            </div>
          </div>
        </Link>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <NavLinks />
        </nav>

        <div className="p-3 border-t border-white/[0.06] space-y-3">
          <BalanceCard />
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#22D3EE] text-[#06121F] font-extrabold flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {user.full_name}
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate">
                {user.member_code}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title={t("signOut")}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-400/10 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#070B1A]/70 backdrop-blur-xl">
          <div className="h-16 flex items-center justify-between gap-3 px-4 sm:px-6">
            {/* Mobile brand / Desktop title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <Link href="/" className="lg:hidden flex items-center gap-2">
                <BrandLogo size={32} />
                <span className="font-extrabold tracking-tight text-sm">
                  NOVA <span className="text-gradient">PAY</span>
                </span>
              </Link>
              <div className="hidden lg:block min-w-0">
                <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-slate-500">
                  {isAdmin ? "Administration" : "Espace membre"}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  {pageTitle}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {utcClock || "UTC"}
              </span>

              <Link
                href="/deposit"
                className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#A78BFA]/30 text-white hover:bg-[#7C3AED]/30 transition"
              >
                <Wallet className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span className="text-xs font-extrabold tabular-nums">
                  {formatUsd(user.balance)}
                </span>
              </Link>

              <LangSwitch />

              <button
                type="button"
                onClick={handleLogout}
                title={t("signOut")}
                className="hidden sm:inline-flex p-2 rounded-xl bg-white/5 hover:bg-rose-400/15 text-slate-300 hover:text-rose-200 border border-white/10 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-[#03060F]/70 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative w-[84%] max-w-xs h-full bg-[#0B1020] border-r border-white/10 flex flex-col shadow-2xl">
            <div className="h-16 flex items-center justify-between px-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <BrandLogo size={32} />
                <span className="font-extrabold tracking-tight text-sm">
                  NOVA <span className="text-gradient">PAY</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3">
              <BalanceCard />
            </div>
            <nav className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
              <NavLinks onNavigate={() => setMenuOpen(false)} />
            </nav>
            <div className="p-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 rounded-xl bg-rose-400/10 hover:bg-rose-400/20 border border-rose-400/30 text-rose-200 text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t("signOut")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile floating navigation */}
      <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 rounded-2xl bg-[#0F1629]/95 backdrop-blur-xl border border-white/10 shadow-2xl">
        <div className="grid grid-cols-5 px-1 py-1.5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            const isAdmItem = item.href === "/admin";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active
                    ? isAdmItem
                      ? "text-[#22D3EE]"
                      : "text-white"
                    : "text-slate-500"
                }`}
              >
                <span
                  className={`w-9 h-7 rounded-lg flex items-center justify-center ${
                    active
                      ? isAdmItem
                        ? "bg-[#22D3EE]/15"
                        : "bg-[#7C3AED]"
                      : ""
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="text-[10px] font-bold mt-0.5 truncate max-w-[60px]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global toast */}
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw]">
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl border text-xs sm:text-sm font-bold flex items-center gap-2 backdrop-blur-xl ${
              toast.kind === "error"
                ? "bg-rose-600/90 text-white border-rose-400/40"
                : toast.kind === "info"
                ? "bg-[#0F1629]/95 text-white border-white/10"
                : "bg-emerald-600/90 text-white border-emerald-400/40"
            }`}
          >
            {toast.kind === "success" && <Sparkles className="w-4 h-4 text-[#A5F3FC]" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
