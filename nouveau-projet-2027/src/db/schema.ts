import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  memberCode: text("member_code").notNull().unique(),
  role: text("role").notNull().default("member"), // "member" | "admin"
  balanceCents: integer("balance_cents").notNull().default(0),
  activePlanCode: text("active_plan_code"),
  activePlanPriceCents: integer("active_plan_price_cents").notNull().default(0),
  planActivatedAt: timestamp("plan_activated_at"),
  faucetpayEmail: text("faucetpay_email").notNull().default(""),
  cryptoWallet: text("crypto_wallet").notNull().default(""),
  telegramHandle: text("telegram_handle").notNull().default(""),
  referredByCode: text("referred_by_code"),
  preferredLang: text("preferred_lang").notNull().default("fr"),
  isBanned: boolean("is_banned").notNull().default(false),
  banReason: text("ban_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const vipPlans = pgTable("vip_plans", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  tranche: text("tranche").notNull(), // decouverte | croissance | prestige | sommet
  trancheLabelFr: text("tranche_label_fr").notNull(),
  trancheLabelEn: text("tranche_label_en").notNull(),
  priceCents: integer("price_cents").notNull(),
  dailyGainCents: integer("daily_gain_cents").notNull(),
  perTaskGainCents: integer("per_task_gain_cents").notNull(),
  tasksPerDay: integer("tasks_per_day").notNull().default(10),
  durationDays: integer("duration_days").notNull().default(160),
  badge: text("badge").notNull().default("VIP"),
  sortOrder: integer("sort_order").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
});

export const paymentChannels = pgTable("payment_channels", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  channelType: text("channel_type").notNull().default("crypto"), // "faucetpay" | "crypto"
  network: text("network").notNull(),
  walletOrEmail: text("wallet_or_email").notNull(),
  accountLabel: text("account_label").notNull(),
  minDepositCents: integer("min_deposit_cents").notNull().default(500),
  minWithdrawCents: integer("min_withdraw_cents").notNull().default(200),
  depositEnabled: boolean("deposit_enabled").notNull().default(true),
  withdrawEnabled: boolean("withdraw_enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(1),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // "deposit" | "withdraw"
  channelId: integer("channel_id"),
  channelName: text("channel_name").notNull(),
  channelType: text("channel_type").notNull().default("crypto"),
  network: text("network").notNull().default(""),
  amountCents: integer("amount_cents").notNull(),
  feeCents: integer("fee_cents").notNull().default(0),
  netAmountCents: integer("net_amount_cents").notNull(),
  senderAddress: text("sender_address"),
  receiverAddress: text("receiver_address"),
  txHashOrRef: text("tx_hash_or_ref"),
  proofImageData: text("proof_image_data"),
  status: text("status").notNull().default("pending"), // "pending" | "approved" | "rejected"
  adminNote: text("admin_note"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const taskCompletions = pgTable(
  "task_completions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskCode: text("task_code").notNull(),
    taskLabel: text("task_label").notNull(),
    cycleDate: text("cycle_date").notNull(), // YYYY-MM-DD UTC
    rewardCents: integer("reward_cents").notNull(),
    planCode: text("plan_code").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("task_user_cycle_code_idx").on(
      table.userId,
      table.cycleDate,
      table.taskCode
    ),
  ]
);

export const ledgerEntries = pgTable("ledger_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // deposit | withdraw | task | plan | referral | admin
  direction: text("direction").notNull(), // credit | debit
  amountCents: integer("amount_cents").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const supportSettings = pgTable("support_settings", {
  id: serial("id").primaryKey(),
  supportLabel: text("support_label")
    .notNull()
    .default("Support Officiel Crypto & FaucetPay"),
  supportHandle: text("support_handle")
    .notNull()
    .default("@NovaPaySupport"),
  supportUrl: text("support_url")
    .notNull()
    .default("https://t.me/NovaPaySupport"),
  groupLabel: text("group_label")
    .notNull()
    .default("Groupe Officiel Membres VIP"),
  groupUrl: text("group_url")
    .notNull()
    .default("https://t.me/NovaPayVIP"),
  supportHours: text("support_hours")
    .notNull()
    .default("7j/7 · 08h00 – 22h00 UTC"),
});
