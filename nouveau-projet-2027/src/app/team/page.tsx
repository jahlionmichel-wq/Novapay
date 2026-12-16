"use client";

import React, { useEffect, useState } from "react";
import { Users, Copy, Info, Award, DollarSign } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";

type TeamMember = {
  id: number;
  full_name: string;
  member_code: string;
  active_plan_code: string | null;
  created_at: string;
  level?: number;
};

type TeamResponse = {
  total_bonus: number;
  levels: {
    l1: TeamMember[];
    l2: TeamMember[];
    l3: TeamMember[];
  };
};

export default function TeamPage() {
  return (
    <AppShell>
      <TeamContent />
    </AppShell>
  );
}

function TeamContent() {
  const { user, t, showToast } = useAuth();
  const [data, setData] = useState<TeamResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    fetch("/api/team")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => showToast("Erreur chargement équipe", "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  const inviteUrl = user?.member_code
    ? `${origin}/login?ref=${encodeURIComponent(user.member_code)}`
    : "";

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast(t("copied"), "success");
    } catch {
      showToast(inviteUrl, "info");
    }
  };

  const l1 = data?.levels?.l1 || [];
  const l2 = data?.levels?.l2 || [];
  const l3 = data?.levels?.l3 || [];

  const allMembers: TeamMember[] = [
    ...l1.map((m) => ({ ...m, level: 1 })),
    ...l2.map((m) => ({ ...m, level: 2 })),
    ...l3.map((m) => ({ ...m, level: 3 })),
  ];

  const filtered =
    levelFilter === "all"
      ? allMembers
      : allMembers.filter((m) => String(m.level) === levelFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-[#A78BFA]" />
            <span>{t("teamTitle")}</span>
          </h1>
          <p className="text-sm text-slate-300 mt-1">{t("teamSubtitle")}</p>
        </div>

        <div className="px-4 py-2.5 rounded-2xl bg-emerald-400/10 border border-emerald-400/30 flex items-center gap-2 shrink-0">
          <DollarSign className="w-4 h-4 text-emerald-300" />
          <span className="text-xs font-bold text-emerald-100">
            Bonus cumulés :{" "}
            <strong className="text-sm font-extrabold tabular-nums">
              {formatUsd(data?.total_bonus || 0)}
            </strong>
          </span>
        </div>
      </div>

      {/* Invite Link Box */}
      <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5">
        <div className="font-bold text-sm text-white">
          {t("inviteLinkTitle")}
        </div>
        <div className="mt-2.5 flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-[#C4B5FD] break-all">
            {inviteUrl || "—"}
          </div>
          <button
            type="button"
            onClick={copyLink}
            className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{t("copyLink")}</span>
          </button>
        </div>
      </div>

      {/* 3 Level Cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { lvl: "1", label: t("level1"), count: l1.length, rate: "10 %" },
          { lvl: "2", label: t("level2"), count: l2.length, rate: "2 %" },
          { lvl: "3", label: t("level3"), count: l3.length, rate: "1 %" },
        ].map((card) => {
          const active = levelFilter === card.lvl;
          return (
            <button
              key={card.lvl}
              type="button"
              onClick={() => setLevelFilter(active ? "all" : card.lvl)}
              className={`rounded-2xl p-4 text-center border transition cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white border-transparent shadow-sm"
                  : "bg-[#0F1629]/90 border-white/10 hover:border-[#A78BFA]/50"
              }`}
            >
              <div
                className={`text-2xl font-extrabold tabular-nums ${
                  active ? "text-[#22D3EE]" : "text-white"
                }`}
              >
                {loading ? "—" : card.count}
              </div>
              <div className="text-xs font-bold mt-0.5">{card.label}</div>
              <div
                className={`text-[10px] font-semibold mt-1 ${
                  active ? "text-slate-300" : "text-slate-400"
                }`}
              >
                Commission : {card.rate}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bonus Notice */}
      <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 flex items-start gap-2.5 leading-relaxed">
        <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <span>{t("teamBonusNotice")}</span>
      </div>

      {/* Members Directory */}
      <div className="bg-[#0F1629]/90 rounded-2xl border border-white/10 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-extrabold text-base text-white">
            Membres rattachés ({filtered.length})
          </h2>
          {levelFilter !== "all" && (
            <button
              type="button"
              onClick={() => setLevelFilter("all")}
              className="text-xs font-bold text-[#A78BFA] hover:underline cursor-pointer"
            >
              Afficher les 3 niveaux
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 rounded-xl bg-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">
            {t("noTeamMembers")}
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((m) => (
              <div
                key={`${m.level}-${m.id}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.03]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-[#22D3EE] text-[11px] font-extrabold shrink-0">
                    Niv. {m.level}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">
                      {m.full_name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      {m.member_code} · {t("joinedOn")}{" "}
                      {new Date(m.created_at).toLocaleDateString("fr-FR")}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                    m.active_plan_code
                      ? "bg-amber-400/20 text-amber-100"
                      : "bg-white/10 text-slate-400"
                  }`}
                >
                  <Award className="w-3 h-3" />
                  {m.active_plan_code ? `VIP ${m.active_plan_code}` : t("none")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
