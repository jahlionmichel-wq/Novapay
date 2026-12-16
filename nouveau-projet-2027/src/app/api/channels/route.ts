import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, paymentChannels } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function serializeChannel(c: typeof paymentChannels.$inferSelect) {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    channel_type: c.channelType as "faucetpay" | "crypto",
    network: c.network,
    wallet_or_email: c.walletOrEmail,
    account_label: c.accountLabel,
    min_deposit: Number((c.minDepositCents / 100).toFixed(2)),
    min_withdraw: Number((c.minWithdrawCents / 100).toFixed(2)),
    deposit_enabled: c.depositEnabled,
    withdraw_enabled: c.withdrawEnabled,
    sort_order: c.sortOrder,
  };
}

export async function GET() {
  try {
    await ensureInitialized();
    const rows = await db
      .select()
      .from(paymentChannels)
      .orderBy(asc(paymentChannels.sortOrder), asc(paymentChannels.id));
    return NextResponse.json(rows.map(serializeChannel));
  } catch (err) {
    console.error("GET /api/channels error:", err);
    return NextResponse.json({ error: "Erreur chargement canaux." }, { status: 500 });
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
    const id = Number(body.id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "ID canal invalide." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(paymentChannels)
      .where(eq(paymentChannels.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Canal de paiement introuvable." }, { status: 404 });
    }

    const updates: Partial<typeof paymentChannels.$inferInsert> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (typeof body.network === "string" && body.network.trim()) {
      updates.network = body.network.trim();
    }
    if (typeof body.wallet_or_email === "string") {
      updates.walletOrEmail = body.wallet_or_email.trim();
    }
    if (typeof body.account_label === "string") {
      updates.accountLabel = body.account_label.trim();
    }
    if (typeof body.min_deposit === "number" && body.min_deposit > 0) {
      updates.minDepositCents = Math.round(body.min_deposit * 100);
    }
    if (typeof body.min_withdraw === "number" && body.min_withdraw > 0) {
      updates.minWithdrawCents = Math.round(body.min_withdraw * 100);
    }

    const nextWallet = updates.walletOrEmail ?? existing.walletOrEmail;
    const nextDepositEnabled =
      typeof body.deposit_enabled === "boolean"
        ? body.deposit_enabled
        : existing.depositEnabled;
    const nextWithdrawEnabled =
      typeof body.withdraw_enabled === "boolean"
        ? body.withdraw_enabled
        : existing.withdrawEnabled;

    if ((nextDepositEnabled || nextWithdrawEnabled) && !nextWallet.trim()) {
      return NextResponse.json(
        { error: "Ajoutez une adresse réelle Wallet / FaucetPay avant d’activer ce canal." },
        { status: 400 }
      );
    }
    if (typeof body.deposit_enabled === "boolean") {
      updates.depositEnabled = body.deposit_enabled;
    }
    if (typeof body.withdraw_enabled === "boolean") {
      updates.withdrawEnabled = body.withdraw_enabled;
    }

    const [updated] = await db
      .update(paymentChannels)
      .set(updates)
      .where(eq(paymentChannels.id, id))
      .returning();

    return NextResponse.json(serializeChannel(updated));
  } catch (err) {
    console.error("PUT /api/channels error:", err);
    return NextResponse.json({ error: "Erreur sauvegarde canal." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const channelType = body.channel_type === "faucetpay" ? "faucetpay" : "crypto";
    const network = String(body.network || "Crypto Network").trim();
    const walletOrEmail = String(body.wallet_or_email || "").trim();
    const accountLabel = String(body.account_label || "Compte Officiel").trim();
    const minDeposit = Math.max(1, Number(body.min_deposit || 5));
    const minWithdraw = Math.max(1, Number(body.min_withdraw || 2));

    if (!name || !walletOrEmail) {
      return NextResponse.json(
        { error: "Nom du canal et adresse Wallet / FaucetPay requis." },
        { status: 400 }
      );
    }

    const code = `${channelType}_${Date.now().toString(36)}`;
    const [created] = await db
      .insert(paymentChannels)
      .values({
        code,
        name,
        channelType,
        network,
        walletOrEmail,
        accountLabel,
        minDepositCents: Math.round(minDeposit * 100),
        minWithdrawCents: Math.round(minWithdraw * 100),
        depositEnabled: true,
        withdrawEnabled: true,
        sortOrder: 99,
      })
      .returning();

    return NextResponse.json(serializeChannel(created));
  } catch (err) {
    console.error("POST /api/channels error:", err);
    return NextResponse.json({ error: "Erreur ajout canal." }, { status: 500 });
  }
}
