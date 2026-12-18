"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  RefreshCw,
  Check,
  X,
  Image as ImageIcon,
  Copy,
  Wallet,
  Headphones,
  KeyRound,
  Ban,
  UserCheck,
  Plus,
  Award,
  DollarSign,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { formatUsd } from "@/lib/i18n";
import type { SerializedUser } from "@/lib/auth";

type AdminTx = {
  id: number;
  user_id: number;
  member_name: string;
  member_code: string;
  member_email: string;
  type: "deposit" | "withdraw";
  channel_name: string;
  channel_type: "faucetpay" | "crypto";
  network: string;
  amount: number;
  fee: number;
  net_amount: number;
  sender_address: string | null;
  receiver_address: string | null;
  reference: string | null;
  has_proof: boolean;
  proof_url: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

type AdminChannel = {
  id: number;
  code: string;
  name: string;
  channel_type: "faucetpay" | "crypto";
  network: string;
  wallet_or_email: string;
  account_label: string;
  min_deposit: number;
  channel_min_deposit: number;
  min_withdraw: number;
  deposit_enabled: boolean;
  withdraw_enabled: boolean;
};

type AdminPlan = {
  id: number;
  code: string;
  name: string;
  price: number;
  daily_gain: number;
  per_task_gain: number;
  duration_days: number;
  is_active: boolean;
};

type SupportConfig = {
  support_label: string;
  support_handle: string;
  support_url: string;
  group_label: string;
  group_url: string;
  support_hours: string;
};

export default function AdminPage() {
  return (
    <AppShell adminOnly>
      <AdminContent />
    </AppShell>
  );
}

function AdminContent() {
  const { t, showToast, refreshUser } = useAuth();

  const [txs, setTxs] = useState<AdminTx[]>([]);
  const [members, setMembers] = useState<SerializedUser[]>([]);
  const [channels, setChannels] = useState<AdminChannel[]>([]);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [support, setSupport] = useState<SupportConfig>({
    support_label: "",
    support_handle: "",
    support_url: "",
    group_label: "",
    group_url: "",
    support_hours: "",
  });

  const [loading, setLoading] = useState(true);
  const [processingTxId, setProcessingTxId] = useState<number | null>(null);
  const [savingChannelId, setSavingChannelId] = useState<number | null>(null);
  const [savingPlanId, setSavingPlanId] = useState<number | null>(null);
  const [savingSupport, setSavingSupport] = useState(false);
  const [processingMemberId, setProcessingMemberId] = useState<number | null>(
    null
  );

  // Modals & UI states
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [adjustModalMember, setAdjustModalMember] =
    useState<SerializedUser | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<"credit" | "debit">(
    "credit"
  );
  const [adjustAmount, setAdjustAmount] = useState("10");
  const [adjustReason, setAdjustReason] = useState(
    "Bonus / Ajustement Administrateur"
  );
  const [adjustSaving, setAdjustSaving] = useState(false);

  // Add New Channel form
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [newChName, setNewChName] = useState("");
  const [newChType, setNewChType] = useState<"faucetpay" | "crypto">("crypto");
  const [newChNetwork, setNewChNetwork] = useState("");
  const [newChAddress, setNewChAddress] = useState("");
  const [newChLabel, setNewChLabel] = useState("");
  const [addingChannel, setAddingChannel] = useState(false);

  // Admin Password
  const [newAdminPwd, setNewAdminPwd] = useState("");
  const [confirmAdminPwd, setConfirmAdminPwd] = useState("");
  const [savingAdminPwd, setSavingAdminPwd] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, memRes, chRes, plRes, supRes] = await Promise.all([
        fetch("/api/transactions?scope=all", { cache: "no-store" }),
        fetch("/api/admin/members", { cache: "no-store" }),
        fetch("/api/channels", { cache: "no-store" }),
        fetch("/api/plans?scope=admin", { cache: "no-store" }),
        fetch("/api/support", { cache: "no-store" }),
      ]);

      if (txRes.ok) {
        const d = await txRes.json();
        setTxs(d.transactions || []);
      }
      if (memRes.ok) {
        const d = await memRes.json();
        if (Array.isArray(d)) setMembers(d);
      }
      if (chRes.ok) {
        const d = await chRes.json();
        if (Array.isArray(d)) setChannels(d);
      }
      if (plRes.ok) {
        const d = await plRes.json();
        if (Array.isArray(d)) setPlans(d);
      }
      if (supRes.ok) {
        const d = await supRes.json();
        if (d) setSupport(d);
      }
    } catch {
      showToast("Erreur lors du chargement des données admin", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(t("copied"), "success");
    } catch {
      showToast(val, "info");
    }
  };

  const handleDecision = async (id: number, decision: "approved" | "rejected") => {
    setProcessingTxId(id);
    try {
      const res = await fetch("/api/transactions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur validation");
      showToast(
        decision === "approved"
          ? "Demande validée et solde $ mis à jour !"
          : "Demande refusée (solde remboursé si retrait).",
        "success"
      );
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur traitement",
        "error"
      );
    } finally {
      setProcessingTxId(null);
    }
  };

  const updateChannelField = <K extends keyof AdminChannel>(
    id: number,
    key: K,
    value: AdminChannel[K]
  ) => {
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [key]: value } : c))
    );
  };

  const handleSaveChannel = async (ch: AdminChannel) => {
    setSavingChannelId(ch.id);
    try {
      const res = await fetch("/api/channels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...ch, min_deposit: ch.channel_min_deposit }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur sauvegarde canal");
      showToast(`${ch.name} mis à jour.`, "success");
      await loadAll();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur sauvegarde canal",
        "error"
      );
    } finally {
      setSavingChannelId(null);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingChannel(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newChName,
          channel_type: newChType,
          network: newChNetwork,
          wallet_or_email: newChAddress,
          account_label: newChLabel || "Compte Officiel",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur ajout canal");
      showToast("Nouveau canal de paiement ajouté !", "success");
      setNewChName("");
      setNewChNetwork("");
      setNewChAddress("");
      setNewChLabel("");
      setShowAddChannel(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erreur ajout", "error");
    } finally {
      setAddingChannel(false);
    }
  };

  const updatePlanField = <K extends keyof AdminPlan>(
    id: number,
    key: K,
    value: AdminPlan[K]
  ) => {
    setPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [key]: value } : p))
    );
  };

  const handleSavePlan = async (pl: AdminPlan) => {
    setSavingPlanId(pl.id);
    try {
      const res = await fetch("/api/plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pl),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur sauvegarde palier");
      showToast(`Palier ${pl.code} mis à jour.`, "success");
      await loadAll();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur sauvegarde palier",
        "error"
      );
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleToggleBan = async (m: SerializedUser) => {
    setProcessingMemberId(m.id);
    try {
      const action = m.is_banned ? "unban" : "ban";
      const res = await fetch("/api/admin/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: m.id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur opération");
      showToast(
        action === "ban"
          ? `${m.full_name} a été suspendu.`
          : `${m.full_name} a été réactivé.`,
        "success"
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erreur membre", "error");
    } finally {
      setProcessingMemberId(null);
    }
  };

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalMember) return;
    setAdjustSaving(true);
    try {
      const res = await fetch("/api/admin/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: adjustModalMember.id,
          action: "adjust_balance",
          direction: adjustDirection,
          amount: Number(adjustAmount),
          reason: adjustReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur ajustement solde");
      showToast(
        `Solde de ${adjustModalMember.full_name} mis à jour (${formatUsd(
          data.balance
        )}) !`,
        "success"
      );
      setAdjustModalMember(null);
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur ajustement",
        "error"
      );
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleSaveSupport = async () => {
    setSavingSupport(true);
    try {
      const res = await fetch("/api/support", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(support),
      });
      if (!res.ok) throw new Error("Erreur sauvegarde support");
      showToast("Paramètres du support enregistrés.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur sauvegarde",
        "error"
      );
    } finally {
      setSavingSupport(false);
    }
  };

  const handleAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPwd.length < 8) {
      showToast(
        "Le mot de passe administrateur doit contenir au moins 8 caractères.",
        "error"
      );
      return;
    }
    if (newAdminPwd !== confirmAdminPwd) {
      showToast("Les deux mots de passe ne correspondent pas.", "error");
      return;
    }
    setSavingAdminPwd(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          new_password: newAdminPwd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur modification");
      setNewAdminPwd("");
      setConfirmAdminPwd("");
      showToast("Mot de passe administrateur mis à jour !", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur mot de passe",
        "error"
      );
    } finally {
      setSavingAdminPwd(false);
    }
  };

  const pendingDeposits = txs.filter(
    (x) => x.type === "deposit" && x.status === "pending"
  );
  const pendingWithdraws = txs.filter(
    (x) => x.type === "withdraw" && x.status === "pending"
  );
  const approvedDepositsVolume = txs
    .filter((x) => x.type === "deposit" && x.status === "approved")
    .reduce((acc, cur) => acc + cur.amount, 0);

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.member_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="rounded-3xl bg-[#1E1B4B] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#22D3EE]">
            <ShieldCheck className="w-4 h-4" />
            <span>ADMINISTRATION · CRYPTO & FAUCETPAY ($)</span>
          </div>
          <h1 className="text-2xl font-extrabold mt-1">{t("adminTitle")}</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            {t("adminSubtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* 4 Admin KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-4">
          <div className="text-xs font-semibold text-slate-500">
            {t("adminMembers")}
          </div>
          <div className="text-2xl font-extrabold text-[#1E1B4B] mt-1 tabular-nums">
            {members.length}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
            {members.filter((m) => m.active_plan_code).length} avec Plan VIP actif
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-4">
          <div className="text-xs font-semibold text-slate-500">
            {t("adminPendingDep")}
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {pendingDeposits.length}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            Total :{" "}
            {formatUsd(
              pendingDeposits.reduce((s, item) => s + item.amount, 0)
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-4">
          <div className="text-xs font-semibold text-slate-500">
            {t("adminPendingWith")}
          </div>
          <div className="text-2xl font-extrabold text-[#7C3AED] mt-1 tabular-nums">
            {pendingWithdraws.length}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            Net à payer :{" "}
            {formatUsd(
              pendingWithdraws.reduce((s, item) => s + item.net_amount, 0)
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DDD6FE] p-4">
          <div className="text-xs font-semibold text-slate-500">
            {t("adminTotalTx")}
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {formatUsd(approvedDepositsVolume)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {txs.length} demandes enregistrées
          </div>
        </div>
      </div>

      {/* Pending Deposits & Pending Withdrawals */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Pending Deposits */}
        <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base text-[#1E1B4B]">
              {t("adminPendingDep")} ({pendingDeposits.length})
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold">
              Crypto & FaucetPay
            </span>
          </div>

          {pendingDeposits.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Aucun dépôt en attente de validation.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingDeposits.map((dep) => (
                <div
                  key={dep.id}
                  className="p-4 rounded-2xl border border-[#EDE9FE] bg-[#FDFCFF] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#1E1B4B]">
                        {dep.member_name}{" "}
                        <span className="text-xs font-mono text-slate-500">
                          ({dep.member_code})
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#7C3AED]">
                        {dep.channel_name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                        +{formatUsd(dep.amount)}
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-[#EDE9FE] text-xs space-y-1 font-mono">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 truncate">
                        Exp: {dep.sender_address || "—"}
                      </span>
                      {dep.sender_address && (
                        <button
                          type="button"
                          onClick={() => copyText(dep.sender_address!)}
                          className="text-slate-500 hover:text-[#1E1B4B] shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#1E1B4B] font-bold truncate">
                        TXID/Réf: {dep.reference || "—"}
                      </span>
                      {dep.reference && (
                        <button
                          type="button"
                          onClick={() => copyText(dep.reference!)}
                          className="text-slate-500 hover:text-[#1E1B4B] shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 font-sans">
                      {new Date(dep.created_at).toLocaleString("fr-FR")}
                    </div>
                  </div>

                  {dep.proof_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewProofUrl(dep.proof_url)}
                      className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Voir la capture d’écran preuve</span>
                    </button>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={processingTxId === dep.id}
                      onClick={() => handleDecision(dep.id, "approved")}
                      className="flex-1 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t("approve")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingTxId === dep.id}
                      onClick={() => handleDecision(dep.id, "rejected")}
                      className="flex-1 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t("reject")}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pending Withdrawals */}
        <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base text-[#1E1B4B]">
              {t("adminPendingWith")} ({pendingWithdraws.length})
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-extrabold">
              Paiement $ / FaucetPay
            </span>
          </div>

          {pendingWithdraws.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Aucun retrait en attente de paiement.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingWithdraws.map((wd) => (
                <div
                  key={wd.id}
                  className="p-4 rounded-2xl border border-[#EDE9FE] bg-[#FDFCFF] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-[#1E1B4B]">
                        {wd.member_name}{" "}
                        <span className="text-xs font-mono text-slate-500">
                          ({wd.member_code})
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#7C3AED]">
                        {wd.channel_name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500 tabular-nums">
                        Brut {formatUsd(wd.amount)} · Frais {formatUsd(wd.fee)}
                      </div>
                      <div className="text-lg font-extrabold text-[#1E1B4B] tabular-nums">
                        Net : {formatUsd(wd.net_amount)}
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-[#EDE9FE] text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#1E1B4B] break-all">
                        Dest : {wd.receiver_address || "—"}
                      </span>
                      {wd.receiver_address && (
                        <button
                          type="button"
                          onClick={() => copyText(wd.receiver_address!)}
                          className="px-2 py-1 rounded bg-[#F5F3FF] border border-[#DDD6FE] text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copier
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(wd.created_at).toLocaleString("fr-FR")}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={processingTxId === wd.id}
                      onClick={() => handleDecision(wd.id, "approved")}
                      className="flex-1 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Marquer Payé</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingTxId === wd.id}
                      onClick={() => handleDecision(wd.id, "rejected")}
                      className="flex-1 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Refuser & Rembourser</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Manage Crypto & FaucetPay Payment Channels */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="font-extrabold text-base text-[#1E1B4B] flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#7C3AED]" />
            <span>{t("manageChannels")}</span>
          </h2>
          <button
            type="button"
            onClick={() => setShowAddChannel(!showAddChannel)}
            className="px-3.5 py-2 rounded-xl bg-[#EDE9FE] hover:bg-[#DDD6FE] text-xs font-extrabold text-[#1E1B4B] flex items-center gap-1.5 self-start sm:self-auto transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter un canal Crypto / FaucetPay</span>
          </button>
        </div>

        <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5 leading-relaxed">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            Avant l’ouverture publique, renseignez vos propres wallets Crypto et votre compte FaucetPay. Les canaux sans adresse restent désactivés pour protéger les dépôts des membres.
          </span>
        </div>

        {showAddChannel && (
          <form
            onSubmit={handleCreateChannel}
            className="mb-5 p-4 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Nom du canal *
              </label>
              <input
                type="text"
                required
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder="Ex: Bitcoin (BTC · FaucetPay)"
                className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Type
              </label>
              <select
                value={newChType}
                onChange={(e) =>
                  setNewChType(
                    e.target.value === "faucetpay" ? "faucetpay" : "crypto"
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-bold"
              >
                <option value="crypto">Crypto On-Chain</option>
                <option value="faucetpay">FaucetPay Instant</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Réseau *
              </label>
              <input
                type="text"
                required
                value={newChNetwork}
                onChange={(e) => setNewChNetwork(e.target.value)}
                placeholder="Ex: Polygon / TRC20 / FaucetPay"
                className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Adresse Wallet de réception ou E-mail FaucetPay *
              </label>
              <input
                type="text"
                required
                value={newChAddress}
                onChange={(e) => setNewChAddress(e.target.value)}
                placeholder="0x... ou pay@novapay.io"
                className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={addingChannel}
                className="w-full py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition cursor-pointer"
              >
                {addingChannel ? t("loading") : "Créer ce canal"}
              </button>
            </div>
          </form>
        )}

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-4 rounded-2xl border border-[#EDE9FE] bg-[#FDFCFF] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-extrabold text-sm text-[#1E1B4B] truncate">
                  {ch.name}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                  {ch.channel_type}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Adresse Wallet / E-mail FaucetPay
                </label>
                <input
                  type="text"
                  value={ch.wallet_or_email}
                  onChange={(e) =>
                    updateChannelField(ch.id, "wallet_or_email", e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Réseau
                  </label>
                  <input
                    type="text"
                    value={ch.network}
                    onChange={(e) =>
                      updateChannelField(ch.id, "network", e.target.value)
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Min Dépôt ($)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={ch.channel_min_deposit}
                    onChange={(e) =>
                      updateChannelField(
                        ch.id,
                        "channel_min_deposit",
                        Number(e.target.value)
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Libellé / Titulaire affiché
                </label>
                <input
                  type="text"
                  value={ch.account_label}
                  onChange={(e) =>
                    updateChannelField(ch.id, "account_label", e.target.value)
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-xs"
                />
              </div>

              <div className="flex items-center justify-between text-xs font-semibold pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ch.deposit_enabled}
                    onChange={(e) =>
                      updateChannelField(
                        ch.id,
                        "deposit_enabled",
                        e.target.checked
                      )
                    }
                  />
                  <span>{t("depositEnabled")}</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ch.withdraw_enabled}
                    onChange={(e) =>
                      updateChannelField(
                        ch.id,
                        "withdraw_enabled",
                        e.target.checked
                      )
                    }
                  />
                  <span>{t("withdrawEnabled")}</span>
                </label>
              </div>

              <button
                type="button"
                disabled={savingChannelId === ch.id}
                onClick={() => handleSaveChannel(ch)}
                className="w-full py-2 rounded-lg bg-[#1E1B4B] hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {savingChannelId === ch.id ? t("loading") : t("saveChannel")}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Manage VIP Plans ($) */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <h2 className="font-extrabold text-base text-[#1E1B4B] mb-4 flex items-center gap-2">
          <Award className="w-5 h-5 text-[#7C3AED]" />
          <span>Gestion des Paliers VIP ($)</span>
        </h2>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {plans.map((pl) => (
            <div
              key={pl.id}
              className="p-3.5 rounded-2xl border border-[#EDE9FE] bg-[#FDFCFF] space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-[#1E1B4B]">
                  {pl.code} · {pl.name}
                </span>
                <label className="flex items-center gap-1 text-[11px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pl.is_active}
                    onChange={(e) =>
                      updatePlanField(pl.id, "is_active", e.target.checked)
                    }
                  />
                  Actif
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                    Prix ($)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={pl.price}
                    onChange={(e) =>
                      updatePlanField(pl.id, "price", Number(e.target.value))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                    Gain / jour ($)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pl.daily_gain}
                    onChange={(e) =>
                      updatePlanField(
                        pl.id,
                        "daily_gain",
                        Number(e.target.value)
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] bg-white text-xs font-bold text-emerald-700 tabular-nums"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingPlanId === pl.id}
                onClick={() => handleSavePlan(pl)}
                className="w-full py-1.5 rounded-lg bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#1E1B4B] text-xs font-bold transition cursor-pointer"
              >
                {savingPlanId === pl.id ? "..." : "Enregistrer"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Member Directory & Balance Adjustment */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="font-extrabold text-base text-[#1E1B4B]">
            {t("memberDirectory")} ({members.length})
          </h2>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Rechercher nom, email, NV-..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-xs focus:outline-none focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EDE9FE] text-slate-500">
                <th className="py-2 pr-3">Membre</th>
                <th className="py-2 pr-3">Code ID</th>
                <th className="py-2 pr-3">Plan VIP</th>
                <th className="py-2 pr-3">Solde ($)</th>
                <th className="py-2 pr-3">FaucetPay / Wallet</th>
                <th className="py-2 pr-3">Statut</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9FE]">
              {filteredMembers.map((m) => (
                <tr key={m.id} className={m.is_banned ? "bg-rose-50/40" : ""}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-[#1E1B4B]">
                      {m.full_name}{" "}
                      {m.role === "admin" && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-[#1E1B4B] text-[#22D3EE] text-[9px] font-extrabold">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">{m.email}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">
                    {m.member_code}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                      {m.active_plan_code || "—"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-extrabold tabular-nums text-[#1E1B4B]">
                    {formatUsd(m.balance)}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-600 max-w-[180px] truncate">
                    {m.faucetpay_email || m.crypto_wallet || "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        m.is_banned
                          ? "bg-rose-100 text-rose-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {m.is_banned ? "Banni" : "Actif"}
                    </span>
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustModalMember(m);
                        setAdjustDirection("credit");
                        setAdjustAmount("10");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold transition cursor-pointer"
                    >
                      <DollarSign className="w-3 h-3" />
                      <span>Solde $</span>
                    </button>

                    {m.role !== "admin" && (
                      <button
                        type="button"
                        disabled={processingMemberId === m.id}
                        onClick={() => handleToggleBan(m)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-50 cursor-pointer ${
                          m.is_banned
                            ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                            : "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {m.is_banned ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Débannir</span>
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5" />
                            <span>Bannir</span>
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Support Settings */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <h2 className="font-extrabold text-base text-[#1E1B4B] mb-4 flex items-center gap-2">
          <Headphones className="w-5 h-5 text-emerald-700" />
          <span>{t("manageSupport")}</span>
        </h2>

        <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl border border-[#EDE9FE] bg-[#FDFCFF]">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Libellé Support Direct
            </label>
            <input
              type="text"
              value={support.support_label}
              onChange={(e) =>
                setSupport((s) => ({ ...s, support_label: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Identifiant / Numéro affiché
            </label>
            <input
              type="text"
              value={support.support_handle}
              onChange={(e) =>
                setSupport((s) => ({ ...s, support_handle: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Lien direct Support (t.me / wa.me)
            </label>
            <input
              type="text"
              value={support.support_url}
              onChange={(e) =>
                setSupport((s) => ({ ...s, support_url: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Lien Groupe Officiel VIP
            </label>
            <input
              type="text"
              value={support.group_url}
              onChange={(e) =>
                setSupport((s) => ({ ...s, group_url: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs font-mono"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 max-w-sm">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Horaires du support
            </label>
            <input
              type="text"
              value={support.support_hours}
              onChange={(e) =>
                setSupport((s) => ({ ...s, support_hours: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#DDD6FE] bg-white text-xs"
            />
          </div>
          <button
            type="button"
            disabled={savingSupport}
            onClick={handleSaveSupport}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition disabled:opacity-50 self-start sm:self-end cursor-pointer"
          >
            {savingSupport ? t("loading") : t("saveSupport")}
          </button>
        </div>
      </section>

      {/* Admin Security Password */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-extrabold text-base text-[#1E1B4B] flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#7C3AED]" />
              <span>Sécurité du Compte Administrateur</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personnalisez le mot de passe de votre compte administrateur principal.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold self-start sm:self-auto">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Accès Admin Verrouillé</span>
          </span>
        </div>

        <form
          onSubmit={handleAdminPassword}
          className="grid sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Nouveau mot de passe (min. 8 car.)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newAdminPwd}
              onChange={(e) => setNewAdminPwd(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Confirmer le mot de passe
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmAdminPwd}
              onChange={(e) => setConfirmAdminPwd(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingAdminPwd}
            className="py-2.5 px-4 rounded-xl bg-[#1E1B4B] hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {savingAdminPwd ? t("loading") : "Mettre à jour le mot de passe"}
          </button>
        </form>
      </section>

      {/* Complete Requests Log */}
      <section className="bg-white rounded-2xl border border-[#DDD6FE] p-5">
        <h2 className="font-extrabold text-base text-[#1E1B4B] mb-3">
          {t("allRequestsHistory")} ({txs.length})
        </h2>
        <div className="space-y-2">
          {txs.slice(0, 25).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#EDE9FE] text-xs"
            >
              <div className="min-w-0">
                <span className="font-bold text-[#1E1B4B]">
                  {item.member_name} ({item.member_code}) ·{" "}
                  {item.type === "deposit" ? t("navDeposit") : t("navWithdraw")}{" "}
                  ({item.channel_name})
                </span>
                <div className="text-slate-500 mt-0.5 font-mono truncate">
                  {new Date(item.created_at).toLocaleString("fr-FR")} ·{" "}
                  {item.type === "deposit"
                    ? `TXID: ${item.reference || "—"}`
                    : `Dest: ${item.receiver_address || "—"}`}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-extrabold tabular-nums text-[#1E1B4B]">
                  {formatUsd(item.amount)}
                </div>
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
        </div>
      </section>

      {/* Proof Screenshot Modal */}
      {previewProofUrl && (
        <div
          onClick={() => setPreviewProofUrl(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm text-[#1E1B4B]">
                Capture d’écran preuve de transfert Crypto / FaucetPay
              </span>
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto rounded-2xl bg-slate-900 flex items-center justify-center p-2">
              <img
                src={previewProofUrl}
                alt="Preuve de dépôt"
                className="max-w-full max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Adjust Member Balance Modal */}
      {adjustModalMember && (
        <div
          onClick={() => setAdjustModalMember(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAdjustBalance}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DDD6FE] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#1E1B4B]">
                Ajuster le solde ($) · {adjustModalMember.full_name}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModalMember(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-xs flex justify-between">
              <span className="text-slate-500">Solde actuel :</span>
              <strong className="font-extrabold text-[#1E1B4B] tabular-nums">
                {formatUsd(adjustModalMember.balance)}
              </strong>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EDE9FE]">
              <button
                type="button"
                onClick={() => setAdjustDirection("credit")}
                className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  adjustDirection === "credit"
                    ? "bg-emerald-700 text-white"
                    : "text-slate-700"
                }`}
              >
                + Créditer ($)
              </button>
              <button
                type="button"
                onClick={() => setAdjustDirection("debit")}
                className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  adjustDirection === "debit"
                    ? "bg-rose-700 text-white"
                    : "text-slate-700"
                }`}
              >
                - Débiter ($)
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Montant en dollars ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-white text-sm font-extrabold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Motif (affiché dans l’historique membre)
              </label>
              <input
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdjustModalMember(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#EDE9FE] text-slate-800 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={adjustSaving}
                className="flex-1 py-2.5 rounded-xl bg-[#1E1B4B] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                {adjustSaving ? t("loading") : "Confirmer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
