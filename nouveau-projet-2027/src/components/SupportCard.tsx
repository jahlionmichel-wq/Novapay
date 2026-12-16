"use client";

import React, { useEffect, useState } from "react";
import { Headphones, MessageCircle, ExternalLink, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

type SupportData = {
  support_label: string;
  support_handle: string;
  support_url: string;
  group_label: string;
  group_url: string;
  support_hours: string;
};

export function SupportCard({ compact = false }: { compact?: boolean }) {
  const { t } = useAuth();
  const [support, setSupport] = useState<SupportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/support")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setSupport(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div
        className={`rounded-2xl bg-white border border-[#DDD6FE] animate-pulse ${
          compact ? "h-16" : "h-32"
        }`}
      />
    );
  }

  if (!support || (!support.support_url && !support.group_url)) {
    return null;
  }

  if (compact) {
    return (
      <div className="mt-5 pt-4 border-t border-[#DDD6FE] space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1.5">
            <Headphones className="w-3.5 h-3.5 text-emerald-700" />
            {t("supportTitle")}
          </span>
          {support.support_hours && (
            <span className="text-[10px] font-semibold text-slate-400">
              {support.support_hours}
            </span>
          )}
        </div>
        {support.support_url && (
          <a
            href={support.support_url}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1E1B4B] hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            <MessageCircle className="w-4 h-4 shrink-0 text-[#34D399]" />
            <span className="truncate">
              {support.support_label || t("supportAdminBtn")}
            </span>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-sm sm:text-base text-[#1E1B4B]">
              {t("supportTitle")}
            </h2>
            <p className="text-xs text-slate-500">{t("supportSubtitle")}</p>
          </div>
        </div>
        {support.support_hours && (
          <span className="text-[11px] font-semibold text-slate-500 bg-[#F5F3FF] border border-[#DDD6FE] px-2.5 py-1 rounded-full self-start sm:self-auto">
            {support.support_hours}
          </span>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {support.support_url && (
          <a
            href={support.support_url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#1E1B4B] hover:bg-[#312E81] text-white border border-slate-800 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#34D399] text-[#1E1B4B] flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-white truncate">
                  {support.support_label || t("supportAdminBtn")}
                </div>
                <div className="text-xs text-slate-300 font-mono mt-0.5 truncate">
                  {support.support_handle || t("supportAdminBtn")}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-[#22D3EE] shrink-0 group-hover:translate-x-0.5 transition" />
          </a>
        )}

        {support.group_url && (
          <a
            href={support.group_url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#FDFCFF] hover:bg-[#EDE9FE] text-[#1E1B4B] border border-[#DDD6FE] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/15 text-[#7C3AED] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-[#1E1B4B] truncate">
                  {support.group_label || t("supportGroupBtn")}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">
                  Crypto & FaucetPay VIP
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-[#7C3AED] shrink-0 group-hover:translate-x-0.5 transition" />
          </a>
        )}
      </div>
    </div>
  );
}
