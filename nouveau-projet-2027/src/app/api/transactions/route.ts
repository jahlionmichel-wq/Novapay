import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  db,
  transactions,
  paymentChannels,
  users,
  ledgerEntries,
  vipPlans,
} from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";
import { sendPaymentRequestNotification } from "@/lib/notifications";
import { hasValidVipForWithdrawal } from "@/lib/vip-eligibility";
import {
  effectiveDepositMinimumCents,
  getMinimumVipDepositCents,
  MIN_WITHDRAW_CENTS,
} from "@/lib/payment-limits";

export const dynamic = "force-dynamic";

function serializeTx(
  t: typeof transactions.$inferSelect,
  member?: { fullName: string; memberCode: string; email: string }
) {
  return {
    id: t.id,
    user_id: t.userId,
    member_name: member?.fullName,
    member_code: member?.memberCode,
    member_email: member?.email,
    type: t.type as "deposit" | "withdraw",
    channel_id: t.channelId,
    channel_name: t.channelName,
    channel_type: t.channelType as "faucetpay" | "crypto",
    network: t.network,
    amount: Number((t.amountCents / 100).toFixed(2)),
    fee: Number((t.feeCents / 100).toFixed(2)),
    net_amount: Number((t.netAmountCents / 100).toFixed(2)),
    sender_address: t.senderAddress,
    receiver_address: t.receiverAddress,
    reference: t.txHashOrRef,
    has_proof: Boolean(t.proofImageData),
    proof_url: t.proofImageData || null,
    status: t.status as "pending" | "approved" | "rejected",
    admin_note: t.adminNote,
    processed_at: t.processedAt ? t.processedAt.toISOString() : null,
    created_at: t.createdAt.toISOString(),
  };
}

export async function GET(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const scope = req.nextUrl.searchParams.get("scope");

    if (scope === "all") {
      if (current.role !== "admin") {
        return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
      }

      const rows = await db
        .select({
          tx: transactions,
          fullName: users.fullName,
          memberCode: users.memberCode,
          email: users.email,
        })
        .from(transactions)
        .innerJoin(users, eq(transactions.userId, users.id))
        .orderBy(desc(transactions.createdAt))
        .limit(200);

      return NextResponse.json({
        transactions: rows.map((r) =>
          serializeTx(r.tx, {
            fullName: r.fullName,
            memberCode: r.memberCode,
            email: r.email,
          })
        ),
      });
    }

    const userTx = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, current.id))
      .orderBy(desc(transactions.createdAt))
      .limit(100);

    const userLedger = await db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.userId, current.id))
      .orderBy(desc(ledgerEntries.createdAt))
      .limit(100);

    return NextResponse.json({
      transactions: userTx.map((t) => ({
        ...serializeTx(t),
        proof_url: null, // save bandwidth on member list
      })),
      ledger: userLedger.map((l) => ({
        id: l.id,
        category: l.category,
        direction: l.direction as "credit" | "debit",
        amount: Number((l.amountCents / 100).toFixed(2)),
        description: l.description,
        created_at: l.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/transactions error:", err);
    return NextResponse.json(
      { error: "Erreur chargement de l’historique." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (current.isBanned && current.role !== "admin") {
      return NextResponse.json({ error: "Compte suspendu." }, { status: 403 });
    }

    const body = await req.json();
    const type = body.type === "withdraw" ? "withdraw" : "deposit";
    const channelId = Number(body.channel_id);
    const amountDollars = Number(body.amount);

    if (!Number.isFinite(amountDollars) || amountDollars <= 0) {
      return NextResponse.json(
        { error: "Veuillez saisir un montant valide en dollars ($)." },
        { status: 400 }
      );
    }

    const amountCents = Math.round(amountDollars * 100);

    const [channel] = Number.isFinite(channelId)
      ? await db
          .select()
          .from(paymentChannels)
          .where(eq(paymentChannels.id, channelId))
          .limit(1)
      : await db
          .select()
          .from(paymentChannels)
          .where(eq(paymentChannels.name, String(body.channel_name || "")))
          .limit(1);

    if (!channel) {
      return NextResponse.json(
        { error: "Canal de paiement introuvable." },
        { status: 404 }
      );
    }

    if (type === "deposit") {
      if (!channel.depositEnabled) {
        return NextResponse.json(
          { error: "Ce canal de dépôt est temporairement indisponible." },
          { status: 400 }
        );
      }
      const vipMinimumCents = await getMinimumVipDepositCents();
      if (vipMinimumCents === null) {
        return NextResponse.json(
          { error: "Aucun plan VIP actif. Les dépôts sont temporairement indisponibles." },
          { status: 400 }
        );
      }
      const minimumDepositCents = effectiveDepositMinimumCents(
        channel.minDepositCents,
        vipMinimumCents
      );
      if (amountCents < minimumDepositCents) {
        return NextResponse.json(
          {
            error: `Le dépôt minimum sur ${channel.name} est de $${(
              minimumDepositCents / 100
            ).toFixed(2)} (palier VIP minimum).`,
          },
          { status: 400 }
        );
      }

      const senderAddress = String(body.sender_address || "").trim();
      const txHashOrRef = String(body.reference || "").trim();
      const proofImageData = String(body.proof_image_data || "").trim();

      if (!senderAddress || !txHashOrRef) {
        return NextResponse.json(
          {
            error:
              "Veuillez renseigner votre adresse expéditrice / e-mail FaucetPay ainsi que le TXID / référence.",
          },
          { status: 400 }
        );
      }
      if (!proofImageData) {
        return NextResponse.json(
          {
            error:
              "Veuillez joindre la capture d’écran preuve du transfert Crypto ou FaucetPay.",
          },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(transactions)
        .values({
          userId: current.id,
          type: "deposit",
          channelId: channel.id,
          channelName: channel.name,
          channelType: channel.channelType,
          network: channel.network,
          amountCents,
          feeCents: 0,
          netAmountCents: amountCents,
          senderAddress: senderAddress.slice(0, 160),
          txHashOrRef: txHashOrRef.slice(0, 160),
          proofImageData,
          status: "pending",
        })
        .returning();

      await sendPaymentRequestNotification({
        id: created.id,
        type: "deposit",
        memberName: current.fullName,
        memberEmail: current.email,
        memberCode: current.memberCode,
        channelName: channel.name,
        network: channel.network,
        amount: amountCents / 100,
        fee: 0,
        netAmount: amountCents / 100,
        senderAddress,
        reference: txHashOrRef,
        adminUrl: new URL("/admin", req.nextUrl.origin).toString(),
      });

      return NextResponse.json({ ok: true, transaction: serializeTx(created) });
    }

    // WITHDRAW FLOW
    if (!current.activePlanCode) {
      return NextResponse.json(
        { error: "Activez d’abord un plan VIP pour débloquer les retraits." },
        { status: 400 }
      );
    }
    if (!channel.withdrawEnabled) {
      return NextResponse.json(
        { error: "Ce canal de retrait est temporairement indisponible." },
        { status: 400 }
      );
    }
    if (amountCents < MIN_WITHDRAW_CENTS || amountCents > 500000) {
      return NextResponse.json(
        { error: "Le retrait doit être compris entre $5.00 et $5,000.00." },
        { status: 400 }
      );
    }

    const receiverAddress = String(body.receiver_address || "").trim();
    if (!receiverAddress || receiverAddress.length < 4) {
      return NextResponse.json(
        {
          error:
            "Veuillez saisir votre adresse Wallet de réception ou votre e-mail / pseudo FaucetPay.",
        },
        { status: 400 }
      );
    }

    const feeCents = Math.round(amountCents * 0.05);
    const netAmountCents = Math.max(0, amountCents - feeCents);

    const createdWithdraw = await db.transaction(async (tx) => {
      const existingPending = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, current.id),
            eq(transactions.type, "withdraw"),
            eq(transactions.status, "pending")
          )
        )
        .limit(1);

      if (existingPending.length > 0) {
        throw new Error(
          "Vous avez déjà une demande de retrait en attente de validation."
        );
      }

      const [freshUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, current.id))
        .limit(1);

      if (!freshUser?.activePlanCode) {
        throw new Error("Un palier VIP actif est obligatoire pour effectuer un retrait.");
      }

      const [activeVip] = await tx
        .select({
          code: vipPlans.code,
          isActive: vipPlans.isActive,
          durationDays: vipPlans.durationDays,
        })
        .from(vipPlans)
        .where(eq(vipPlans.code, freshUser.activePlanCode))
        .limit(1);

      if (
        !activeVip ||
        !hasValidVipForWithdrawal(
          freshUser.planActivatedAt,
          activeVip.durationDays,
          activeVip.isActive
        )
      ) {
        throw new Error("Votre palier VIP est inactif ou expiré. Activez un nouveau palier pour retirer.");
      }
      if (freshUser.balanceCents < amountCents) {
        throw new Error("Solde disponible ($) insuffisant.");
      }

      await tx
        .update(users)
        .set({
          balanceCents: sql`${users.balanceCents} - ${amountCents}`,
        })
        .where(eq(users.id, current.id));

      const [inserted] = await tx
        .insert(transactions)
        .values({
          userId: current.id,
          type: "withdraw",
          channelId: channel.id,
          channelName: channel.name,
          channelType: channel.channelType,
          network: channel.network,
          amountCents,
          feeCents,
          netAmountCents,
          receiverAddress: receiverAddress.slice(0, 160),
          status: "pending",
        })
        .returning();

      await tx.insert(ledgerEntries).values({
        userId: current.id,
        category: "withdraw",
        direction: "debit",
        amountCents,
        description: `Demande de retrait · ${channel.name} (Net: $${(
          netAmountCents / 100
        ).toFixed(2)})`,
      });

      return inserted;
    });

    await sendPaymentRequestNotification({
      id: createdWithdraw.id,
      type: "withdraw",
      memberName: current.fullName,
      memberEmail: current.email,
      memberCode: current.memberCode,
      channelName: channel.name,
      network: channel.network,
      amount: amountCents / 100,
      fee: feeCents / 100,
      netAmount: netAmountCents / 100,
      receiverAddress,
      adminUrl: new URL("/admin", req.nextUrl.origin).toString(),
    });

    return NextResponse.json({
      ok: true,
      transaction: serializeTx(createdWithdraw),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de l’opération.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = await req.json();
    const txId = Number(body.id);
    const decision = body.decision === "approved" ? "approved" : body.decision === "rejected" ? "rejected" : null;

    if (!Number.isFinite(txId) || !decision) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      const [targetTx] = await tx
        .select()
        .from(transactions)
        .where(eq(transactions.id, txId))
        .limit(1);

      if (!targetTx) {
        throw new Error("Transaction introuvable.");
      }
      if (targetTx.status !== "pending") {
        throw new Error("Cette demande a déjà été traitée.");
      }

      const [txOwner] = await tx
        .select()
        .from(users)
        .where(eq(users.id, targetTx.userId))
        .limit(1);

      if (!txOwner) {
        throw new Error("Membre introuvable.");
      }

      if (targetTx.type === "deposit") {
        if (decision === "approved") {
          await tx
            .update(users)
            .set({
              balanceCents: sql`${users.balanceCents} + ${targetTx.amountCents}`,
            })
            .where(eq(users.id, txOwner.id));

          await tx.insert(ledgerEntries).values({
            userId: txOwner.id,
            category: "deposit",
            direction: "credit",
            amountCents: targetTx.amountCents,
            description: `Dépôt validé · ${targetTx.channelName}`,
          });

          // 3-Level Referral Commission in USD ($): L1 = 10%, L2 = 2%, L3 = 1%
          const rates = [
            { level: 1, rate: 0.1, label: "10 %" },
            { level: 2, rate: 0.02, label: "2 %" },
            { level: 3, rate: 0.01, label: "1 %" },
          ];
          let nextRefCode = txOwner.referredByCode;
          for (const tier of rates) {
            if (!nextRefCode) break;
            const [sponsor] = await tx
              .select()
              .from(users)
              .where(eq(users.memberCode, nextRefCode))
              .limit(1);
            if (!sponsor) break;

            const bonusCents = Math.round(targetTx.amountCents * tier.rate);
            if (bonusCents > 0 && !sponsor.isBanned) {
              await tx
                .update(users)
                .set({
                  balanceCents: sql`${users.balanceCents} + ${bonusCents}`,
                })
                .where(eq(users.id, sponsor.id));

              await tx.insert(ledgerEntries).values({
                userId: sponsor.id,
                category: "referral",
                direction: "credit",
                amountCents: bonusCents,
                description: `Commission équipe Niveau ${tier.level} (${tier.label}) · ${txOwner.fullName}`,
              });
            }
            nextRefCode = sponsor.referredByCode;
          }
        }
      } else if (targetTx.type === "withdraw") {
        if (decision === "rejected") {
          // Refund deducted balance automatically
          await tx
            .update(users)
            .set({
              balanceCents: sql`${users.balanceCents} + ${targetTx.amountCents}`,
            })
            .where(eq(users.id, txOwner.id));

          await tx.insert(ledgerEntries).values({
            userId: txOwner.id,
            category: "withdraw",
            direction: "credit",
            amountCents: targetTx.amountCents,
            description: `Remboursement retrait refusé · ${targetTx.channelName}`,
          });
        }
      }

      await tx
        .update(transactions)
        .set({
          status: decision,
          processedAt: new Date(),
        })
        .where(eq(transactions.id, targetTx.id));
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur traitement demande.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
