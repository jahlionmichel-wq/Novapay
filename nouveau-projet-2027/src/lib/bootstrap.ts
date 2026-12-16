import { sql, count } from "drizzle-orm";
import { db, users, vipPlans, paymentChannels, supportSettings } from "@/db";
import { hashPassword } from "./auth";

const globalForInit = globalThis as typeof globalThis & {
  __htBootstrapPromise?: Promise<void>;
  __htBootstrapCheckedAt?: number;
};

/** Échelle des paliers VIP (V1 → V8). */
export const VIP_PLAN_NAMES = [
  "Nova Moyen",
  "Nova Confort",
  "Nova Premium",
  "Nova Élite",
  "Nova Prestige",
  "Nova Fortune",
  "Nova Millionnaire",
  "Nova Billionaire",
] as const;

/** Marqueur des adresses de réception à remplacer par l’administrateur. */
export const ADDRESS_PLACEHOLDER = "À CONFIGURER";

export function getUtcCycleDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

async function runBootstrap(): Promise<void> {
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
      support_handle TEXT NOT NULL DEFAULT '',
      support_url TEXT NOT NULL DEFAULT '',
      group_label TEXT NOT NULL DEFAULT 'Groupe Officiel Membres VIP',
      group_url TEXT NOT NULL DEFAULT '',
      support_hours TEXT NOT NULL DEFAULT '7j/7 · 08h00 – 22h00 UTC'
    );
  `);

  // 1. Paliers VIP en USD ($)
  const [{ value: plansCount }] = await db.select({ value: count() }).from(vipPlans);
  if (plansCount === 0) {
    const tranches = [
      { key: "decouverte", fr: "Tranche 1 · Découverte", en: "Tier 1 · Discovery" },
      { key: "croissance", fr: "Tranche 2 · Croissance", en: "Tier 2 · Growth" },
      { key: "prestige", fr: "Tranche 3 · Prestige", en: "Tier 3 · Prestige" },
      { key: "sommet", fr: "Tranche 4 · Summit", en: "Tier 4 · Summit" },
    ];
    tranches[3].fr = "Tranche 4 · Sommet";
    const prices = [500, 1500, 3500, 7500, 15000, 30000, 60000, 120000];
    const dailyGains = [40, 120, 280, 600, 1200, 2400, 4800, 9600];

    await db.insert(vipPlans).values(
      VIP_PLAN_NAMES.map((name, i) => {
        const tranche = tranches[Math.floor(i / 2)];
        return {
          code: `V${i + 1}`,
          name,
          tranche: tranche.key,
          trancheLabelFr: tranche.fr,
          trancheLabelEn: tranche.en,
          priceCents: prices[i],
          dailyGainCents: dailyGains[i],
          perTaskGainCents: Math.round(dailyGains[i] / 10),
          tasksPerDay: 10,
          durationDays: 160,
          badge: `VIP ${i + 1}`,
          sortOrder: i + 1,
          isActive: true,
        };
      })
    );
  }

  // 1b. Renommage des anciens libellés (bases existantes)
  await db.execute(sql`
    UPDATE vip_plans SET name = CASE code
      WHEN 'V1' THEN ${VIP_PLAN_NAMES[0]} WHEN 'V2' THEN ${VIP_PLAN_NAMES[1]}
      WHEN 'V3' THEN ${VIP_PLAN_NAMES[2]} WHEN 'V4' THEN ${VIP_PLAN_NAMES[3]}
      WHEN 'V5' THEN ${VIP_PLAN_NAMES[4]} WHEN 'V6' THEN ${VIP_PLAN_NAMES[5]}
      WHEN 'V7' THEN ${VIP_PLAN_NAMES[6]} WHEN 'V8' THEN ${VIP_PLAN_NAMES[7]}
      ELSE name END
    WHERE name LIKE 'Nova Task %' OR name LIKE 'Horizon Task %'
  `);

  // 2. Canaux de paiement Crypto & FaucetPay.
  //    Les adresses de réception doivent être saisies par l’administrateur ;
  //    les dépôts restent désactivés tant que ce n’est pas fait.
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
        walletOrEmail: `${ADDRESS_PLACEHOLDER} · e-mail FaucetPay`,
        accountLabel: "Compte Marchand FaucetPay Officiel",
        minDepositCents: 500,
        minWithdrawCents: 200,
        depositEnabled: false,
        withdrawEnabled: true,
        sortOrder: 1,
      },
      {
        code: "usdt_trc20",
        name: "USDT (TRC20 · Réseau TRON)",
        channelType: "crypto",
        network: "TRON (TRC20)",
        walletOrEmail: `${ADDRESS_PLACEHOLDER} · adresse USDT TRC20`,
        accountLabel: "Trésorerie USDT TRC20 Officielle",
        minDepositCents: 500,
        minWithdrawCents: 500,
        depositEnabled: false,
        withdrawEnabled: true,
        sortOrder: 2,
      },
      {
        code: "usdt_bep20",
        name: "USDT (BEP20 · BNB Smart Chain)",
        channelType: "crypto",
        network: "BNB Smart Chain (BEP20)",
        walletOrEmail: `${ADDRESS_PLACEHOLDER} · adresse USDT BEP20`,
        accountLabel: "Trésorerie USDT BEP20 Officielle",
        minDepositCents: 500,
        minWithdrawCents: 500,
        depositEnabled: false,
        withdrawEnabled: true,
        sortOrder: 3,
      },
      {
        code: "trx_trc20",
        name: "TRON (TRX · Réseau TRC20)",
        channelType: "crypto",
        network: "TRON (TRC20 / FaucetPay)",
        walletOrEmail: `${ADDRESS_PLACEHOLDER} · adresse TRX`,
        accountLabel: "Wallet TRX Officiel (Conversion auto en $)",
        minDepositCents: 500,
        minWithdrawCents: 200,
        depositEnabled: false,
        withdrawEnabled: true,
        sortOrder: 4,
      },
      {
        code: "ltc_crypto",
        name: "Litecoin (LTC · On-Chain / FaucetPay)",
        channelType: "crypto",
        network: "Litecoin Mainnet",
        walletOrEmail: `${ADDRESS_PLACEHOLDER} · adresse LTC`,
        accountLabel: "Wallet Litecoin Officiel (Conversion auto en $)",
        minDepositCents: 500,
        minWithdrawCents: 500,
        depositEnabled: false,
        withdrawEnabled: true,
        sortOrder: 5,
      },
    ]);
  }

  // 3. Paramètres du support (liens à renseigner dans l’administration)
  const [{ value: supportCount }] = await db
    .select({ value: count() })
    .from(supportSettings);
  if (supportCount === 0) {
    await db.insert(supportSettings).values({
      supportLabel: "Support Direct Crypto & FaucetPay",
      supportHandle: "",
      supportUrl: "",
      groupLabel: "Groupe Officiel Membres VIP ($)",
      groupUrl: "",
      supportHours: "7j/7 · 08h00 – 22h00 UTC",
    });
  }

  // 4. Compte administrateur unique (aucune donnée de démonstration).
  //    Personnalisable via les variables d’environnement ADMIN_EMAIL,
  //    ADMIN_PASSWORD et ADMIN_NAME au premier démarrage.
  const [{ value: usersCount }] = await db.select({ value: count() }).from(users);
  if (usersCount === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@novapay.io")
      .trim()
      .toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin1234!";
    const adminName = process.env.ADMIN_NAME || "Administrateur Principal";

    await db.insert(users).values({
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      fullName: adminName,
      memberCode: "NV-ADMIN1",
      role: "admin",
      balanceCents: 0,
      preferredLang: "fr",
    });
  }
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

  // Filet de sécurité : si la base a été vidée pendant que le serveur
  // tournait, on la ré-initialise (compte admin compris).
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
