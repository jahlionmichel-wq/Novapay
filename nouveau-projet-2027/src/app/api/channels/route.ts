import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, paymentChannels } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";
import {
  effectiveDepositMinimumCents,
  getMinimumVipDepositCents,
  MIN_WITHDRAW_CENTS,
} from "@/lib/payment-limits";

export const dynamic = "force-dynamic";

function getChannelAsset(c: typeof paymentChannels.$inferSelect): string {
  const codeAssets: Record<string, string> = {
    faucetpay: "FaucetPay",
    usdt_trc20: "USDT",
    usdt_bep20: "USDT",
    trx_trc20: "TRX",
    ltc_crypto: "LTC",
  };
  if (codeAssets[c.code]) return codeAssets[c.code];

  const match = c.name.match(
    /^(USDT|USDC|BTC|ETH|LTC|TRX|DOGE|BNB|SOL|BCH|DASH|DGB|ZEC|FEY)\b/i
  );
  return match ? match[1].toUpperCase() : c.channelType === "faucetpay" ? "FaucetPay" : "Crypto";
}

function serializeChannel(
  c: typeof paymentChannels.$inferSelect,
  vipMinimumCents: number | null
) {
  const minDepositCents = effectiveDepositMinimumCents(
    c.minDepositCents,
    vipMinimumCents
  );
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    asset: getChannelAsset(c),
    channel_type: c.channelType as "faucetpay" | "crypto",
    network: c.network,
    wallet_or_email: c.walletOrEmail,
    account_label: c.accountLabel,
    min_deposit: Number((minDepositCents / 100).toFixed(2)),
    channel_min_deposit: Number((c.minDepositCents / 100).toFixed(2)),
    vip_minimum_deposit:
      vipMinimumCents === null ? null : Number((vipMinimumCents / 100).toFixed(2)),
    min_withdraw: MIN_WITHDRAW_CENTS / 100,
    deposit_enabled: c.depositEnabled && vipMinimumCents !== null,
    withdraw_enabled: c.withdrawEnabled,
    sort_order: c.sortOrder,
  };
}

export async function GET() {
  try {
    await ensureInitialized();
    const [rows, vipMinimumCents] = await Promise.all([
      db.select()
        .from(paymentChannels)
        .orderBy(asc(paymentChannels.sortOrder), asc(paymentChannels.id)),
      getMinimumVipDepositCents(),
    ]);
    return NextResponse.json(
      rows.map((channel) => serializeChannel(channel, vipMinimumCents))
    );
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
    // The withdrawal minimum is fixed at $5 for all payment channels.
    updates.minWithdrawCents = MIN_WITHDRAW_CENTS;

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

    const vipMinimumCents = await getMinimumVipDepositCents();
    return NextResponse.json(serializeChannel(updated, vipMinimumCents));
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
    const minWithdraw = MIN_WITHDRAW_CENTS / 100;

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

    const vipMinimumCents = await getMinimumVipDepositCents();
    return NextResponse.json(serializeChannel(created, vipMinimumCents));
  } catch (err) {
    console.error("POST /api/channels error:", err);
    return NextResponse.json({ error: "Erreur ajout canal." }, { status: 500 });
  }
}
