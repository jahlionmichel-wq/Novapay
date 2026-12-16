import { sql, count, eq, and } from "drizzle-orm";
import {
  db,
  users,
  vipPlans,
  paymentChannels,
  supportSettings,
} from "@/db";
import { hashPassword } from "./auth";

const globalForInit = globalThis as typeof globalThis & {
  __htBootstrapPromise?: Promise<void>;
  __htBootstrapCheckedAt?: number;
};

export function getUtcCycleDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

async function runBootstrap(): Promise<void> {
  // Ensure schema tables exist safely
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      member_code TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'member',
      balance_cents INTEGER NOT NULL DEFAULT 0,
      active_plan_code TEXT,
      active_plan_price_cents INTEGER NOT NULL DEFAULT 0,
      plan_activated_at TIMESTAMP,
      faucetpay_email TEXT NOT NULL DEFAULT '',
      crypto_wallet TEXT NOT NULL DEFAULT '',
      telegram_handle TEXT NOT NULL DEFAULT '',
      referred_by_code TEXT,
      preferred_lang TEXT NOT NULL DEFAULT 'fr',
      is_banned BOOLEAN NOT NULL DEFAULT FALSE,
      ban_reason TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id SERIAL PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS vip_plans (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tranche TEXT NOT NULL,
      tranche_label_fr TEXT NOT NULL,
      tranche_label_en TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      daily_gain_cents INTEGER NOT NULL,
      per_task_gain_cents INTEGER NOT NULL,
      tasks_per_day INTEGER NOT NULL DEFAULT 10,
      duration_days INTEGER NOT NULL DEFAULT 160,
      badge TEXT NOT NULL DEFAULT 'VIP',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS payment_channels (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      channel_type TEXT NOT NULL DEFAULT 'crypto',
      network TEXT NOT NULL,
      wallet_or_email TEXT NOT NULL,
      account_label TEXT NOT NULL,
      min_deposit_cents INTEGER NOT NULL DEFAULT 500,
      min_withdraw_cents INTEGER NOT NULL DEFAULT 200,
      deposit_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      withdraw_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      channel_id INTEGER,
      channel_name TEXT NOT NULL,
      channel_type TEXT NOT NULL DEFAULT 'crypto',
      network TEXT NOT NULL DEFAULT '',
      amount_cents INTEGER NOT NULL,
      fee_cents INTEGER NOT NULL DEFAULT 0,
      net_amount_cents INTEGER NOT NULL,
      sender_address TEXT,
      receiver_address TEXT,
      tx_hash_or_ref TEXT,
      proof_image_data TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT,
      processed_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS task_completions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      task_code TEXT NOT NULL,
      task_label TEXT NOT NULL,
      cycle_date TEXT NOT NULL,
      reward_cents INTEGER NOT NULL,
      plan_code TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS task_user_cycle_code_idx
      ON task_completions(user_id, cycle_date, task_code);

    CREATE TABLE IF NOT EXISTS ledger_entries (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      direction TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS support_settings (
      id SERIAL PRIMARY KEY,
      support_label TEXT NOT NULL DEFAULT 'Support Officiel Crypto & FaucetPay',
      support_handle TEXT NOT NULL DEFAULT '@NovaPaySupport',
      support_url TEXT NOT NULL DEFAULT 'https://t.me/NovaPaySupport',
      group_label TEXT NOT NULL DEFAULT 'Groupe Officiel Membres VIP',
      group_url TEXT NOT NULL DEFAULT 'https://t.me/NovaPayVIP',
      support_hours TEXT NOT NULL DEFAULT '7j/7 · 08h00 – 22h00 UTC'
    );
  `);

  // 1. Seed VIP Plans in USD ($)
  const [{ value: plansCount }] = await db.select({ value: count() }).from(vipPlans);
  if (plansCount === 0) {
    await db.insert(vipPlans).values([
      {
        code: "V1",
        name: "NOVA Moyen",
        tranche: "decouverte",
        trancheLabelFr: "Tranche 1 · Découverte",
        trancheLabelEn: "Tier 1 · Discovery",
        priceCents: 500, // $5.00
        dailyGainCents: 40, // $0.40 / day
        perTaskGainCents: 4, // $0.04 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 1",
        sortOrder: 1,
        isActive: true,
      },
      {
        code: "V2",
        name: "NOVA Bronze",
        tranche: "decouverte",
        trancheLabelFr: "Tranche 1 · Découverte",
        trancheLabelEn: "Tier 1 · Discovery",
        priceCents: 1500, // $15.00
        dailyGainCents: 120, // $1.20 / day
        perTaskGainCents: 12, // $0.12 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 2",
        sortOrder: 2,
        isActive: true,
      },
      {
        code: "V3",
        name: "NOVA Silver",
        tranche: "croissance",
        trancheLabelFr: "Tranche 2 · Croissance",
        trancheLabelEn: "Tier 2 · Growth",
        priceCents: 3500, // $35.00
        dailyGainCents: 280, // $2.80 / day
        perTaskGainCents: 28, // $0.28 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 3",
        sortOrder: 3,
        isActive: true,
      },
      {
        code: "V4",
        name: "NOVA Gold",
        tranche: "croissance",
        trancheLabelFr: "Tranche 2 · Croissance",
        trancheLabelEn: "Tier 2 · Growth",
        priceCents: 7500, // $75.00
        dailyGainCents: 600, // $6.00 / day
        perTaskGainCents: 60, // $0.60 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 4",
        sortOrder: 4,
        isActive: true,
      },
      {
        code: "V5",
        name: "NOVA Platinum",
        tranche: "prestige",
        trancheLabelFr: "Tranche 3 · Prestige",
        trancheLabelEn: "Tier 3 · Prestige",
        priceCents: 15000, // $150.00
        dailyGainCents: 1200, // $12.00 / day
        perTaskGainCents: 120, // $1.20 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 5",
        sortOrder: 5,
        isActive: true,
      },
      {
        code: "V6",
        name: "NOVA Diamond",
        tranche: "prestige",
        trancheLabelFr: "Tranche 3 · Prestige",
        trancheLabelEn: "Tier 3 · Prestige",
        priceCents: 30000, // $300.00
        dailyGainCents: 2400, // $24.00 / day
        perTaskGainCents: 240, // $2.40 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 6",
        sortOrder: 6,
        isActive: true,
      },
      {
        code: "V7",
        name: "NOVA Millionnaire",
        tranche: "sommet",
        trancheLabelFr: "Tranche 4 · Sommet",
        trancheLabelEn: "Tier 4 · Summit",
        priceCents: 60000, // $600.00
        dailyGainCents: 4800, // $48.00 / day
        perTaskGainCents: 480, // $4.80 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 7",
        sortOrder: 7,
        isActive: true,
      },
      {
        code: "V8",
        name: "NOVA Billionaire",
        tranche: "sommet",
        trancheLabelFr: "Tranche 4 · Sommet",
        trancheLabelEn: "Tier 4 · Summit",
        priceCents: 120000, // $1,200.00
        dailyGainCents: 9600, // $96.00 / day
        perTaskGainCents: 960, // $9.60 / task
        tasksPerDay: 10,
        durationDays: 160,
        badge: "VIP 8",
        sortOrder: 8,
        isActive: true,
      },
    ]);
  }

  // Keep the existing VIP codes, prices and rewards; only refresh their display names.
  await Promise.all([
    db.update(vipPlans).set({ name: "NOVA Moyen" }).where(eq(vipPlans.code, "V1")),
    db.update(vipPlans).set({ name: "NOVA Bronze" }).where(eq(vipPlans.code, "V2")),
    db.update(vipPlans).set({ name: "NOVA Silver" }).where(eq(vipPlans.code, "V3")),
    db.update(vipPlans).set({ name: "NOVA Gold" }).where(eq(vipPlans.code, "V4")),
    db.update(vipPlans).set({ name: "NOVA Platinum" }).where(eq(vipPlans.code, "V5")),
    db.update(vipPlans).set({ name: "NOVA Diamond" }).where(eq(vipPlans.code, "V6")),
    db.update(vipPlans).set({ name: "NOVA Millionnaire" }).where(eq(vipPlans.code, "V7")),
    db.update(vipPlans).set({ name: "NOVA Billionaire" }).where(eq(vipPlans.code, "V8")),
  ]);

  // 2. Seed Crypto & FaucetPay Payment Channels
  const [{ value: channelsCount }] = await db
    .select({ value: count() })
    .from(paymentChannels);
  if (channelsCount === 0) {
    await db.insert(paymentChannels).values([
      {
        code: "faucetpay",
        name: "FaucetPay (USDT / TRX / LTC Instant)",
        channelType: "faucetpay",
        network: "FaucetPay Instant (0 frais réseau)",
        walletOrEmail: "",
        accountLabel: "À configurer par l’administrateur",
        minDepositCents: 500, // $5.00
        minWithdrawCents: 200, // $2.00
        depositEnabled: false,
        withdrawEnabled: false,
        sortOrder: 1,
      },
      {
        code: "usdt_trc20",
        name: "USDT (TRC20 · Réseau TRON)",
        channelType: "crypto",
        network: "TRON (TRC20)",
        walletOrEmail: "",
        accountLabel: "À configurer par l’administrateur",
        minDepositCents: 500, // $5.00
        minWithdrawCents: 500, // $5.00
        depositEnabled: false,
        withdrawEnabled: false,
        sortOrder: 2,
      },
      {
        code: "usdt_bep20",
        name: "USDT (BEP20 · BNB Smart Chain)",
        channelType: "crypto",
        network: "BNB Smart Chain (BEP20)",
        walletOrEmail: "",
        accountLabel: "À configurer par l’administrateur",
        minDepositCents: 500, // $5.00
        minWithdrawCents: 500, // $5.00
        depositEnabled: false,
        withdrawEnabled: false,
        sortOrder: 3,
      },
      {
        code: "trx_trc20",
        name: "TRON (TRX · Réseau TRC20)",
        channelType: "crypto",
        network: "TRON (TRC20 / FaucetPay)",
        walletOrEmail: "",
        accountLabel: "À configurer par l’administrateur",
        minDepositCents: 500,
        minWithdrawCents: 200,
        depositEnabled: false,
        withdrawEnabled: false,
        sortOrder: 4,
      },
      {
        code: "ltc_crypto",
        name: "Litecoin (LTC · On-Chain / FaucetPay)",
        channelType: "crypto",
        network: "Litecoin Mainnet",
        walletOrEmail: "",
        accountLabel: "À configurer par l’administrateur",
        minDepositCents: 500,
        minWithdrawCents: 500,
        depositEnabled: false,
        withdrawEnabled: false,
        sortOrder: 5,
      },
    ]);
  }

  // 3. Seed Support Settings
  const [{ value: supportCount }] = await db
    .select({ value: count() })
    .from(supportSettings);
  if (supportCount === 0) {
    await db.insert(supportSettings).values({
      supportLabel: "Support officiel à configurer",
      supportHandle: "",
      supportUrl: "",
      groupLabel: "Groupe officiel à configurer",
      groupUrl: "",
      supportHours: "",
    });
  }

  // Remove the known demo referral accounts and their dependent sessions/history.
  await db.execute(sql`DELETE FROM users WHERE member_code IN
    ('NV-VIP777', 'NV-LUCAS9', 'NV-SARAH4', 'NV-KEVIN2', 'NV-NADIA3')`);

  // Clear only the known preview support links; preserve any real contacts that
  // the administrator has already configured.
  await db.execute(sql`UPDATE support_settings
    SET support_label = 'Support officiel à configurer',
        support_handle = '',
        support_url = '',
        group_label = 'Groupe officiel à configurer',
        group_url = '',
        support_hours = ''
    WHERE support_url = 'https://t.me/NovaPaySupport'
       OR group_url = 'https://t.me/NovaPayVIP'`);

  // Create the initial administrator only. Demo member accounts and sample
  // deposits / withdrawals are never seeded in a launch-ready database.
  const [{ value: usersCount }] = await db.select({ value: count() }).from(users);
  if (usersCount === 0) {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    if (!adminEmail || !adminEmail.includes("@")) {
      throw new Error("Set a valid ADMIN_EMAIL before initializing the database");
    }
    if (adminPassword.length < 12) {
      throw new Error("ADMIN_PASSWORD must be at least 12 characters long");
    }
    await db.insert(users).values({
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      fullName: "Administrateur Principal",
      memberCode: "NV-ADMIN1",
      role: "admin",
      balanceCents: 0,
      activePlanCode: null,
      activePlanPriceCents: 0,
      planActivatedAt: null,
      faucetpayEmail: "",
      cryptoWallet: "",
      telegramHandle: "",
      preferredLang: "fr",
    });
  }

  // One-time safeguard for earlier preview installs that had seeded example
  // payment addresses. Do not disable channels after an administrator replaces
  // an example address with a real wallet/FaucetPay account.
  const oldPaymentAddresses = [
    { code: "faucetpay", address: "pay@novapay.io" },
    { code: "usdt_trc20", address: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE" },
    { code: "usdt_bep20", address: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e" },
    { code: "trx_trc20", address: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE" },
    { code: "ltc_crypto", address: "ltc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh" },
  ];
  await Promise.all(
    oldPaymentAddresses.map(({ code, address }) =>
      db
        .update(paymentChannels)
        .set({
          walletOrEmail: "",
          accountLabel: "À configurer par l’administrateur",
          depositEnabled: false,
          withdrawEnabled: false,
        })
        .where(
          and(
            eq(paymentChannels.code, code),
            eq(paymentChannels.walletOrEmail, address)
          )
        )
    )
  );

}

function startBootstrap(): Promise<void> {
  const p = runBootstrap().catch((err) => {
    if (globalForInit.__htBootstrapPromise === p) {
      globalForInit.__htBootstrapPromise = undefined;
    }
    throw err;
  });
  globalForInit.__htBootstrapPromise = p;
  globalForInit.__htBootstrapCheckedAt = Date.now();
  return p;
}

export async function ensureInitialized(): Promise<void> {
  if (!globalForInit.__htBootstrapPromise) {
    return startBootstrap();
  }

  await globalForInit.__htBootstrapPromise;

  // Cheap safety net: if the database was reset while the server kept running
  // (tables dropped / emptied), seed it again instead of failing silently.
  const now = Date.now();
  if (now - (globalForInit.__htBootstrapCheckedAt ?? 0) > 10000) {
    globalForInit.__htBootstrapCheckedAt = now;
    let healthy = true;
    try {
      const r = await db.execute(sql`select 1 from users limit 1`);
      healthy = r.rows.length > 0;
    } catch {
      healthy = false;
    }
    if (!healthy) {
      await startBootstrap();
    }
  }
}
