import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { eq, and, gt, inArray } from "drizzle-orm";
import { db, users, sessions } from "@/db";

export const SESSION_COOKIE_NAME = "ht_session_token";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

export function generateMemberCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `NV-${suffix}`;
}

export type SerializedUser = {
  id: number;
  email: string;
  full_name: string;
  member_code: string;
  role: "member" | "admin";
  balance: number;
  balance_cents: number;
  active_plan_code: string | null;
  active_plan_price: number;
  plan_activated_at: string | null;
  faucetpay_email: string;
  crypto_wallet: string;
  telegram_handle: string;
  referred_by_code: string | null;
  preferred_lang: "fr" | "en";
  is_banned: boolean;
  ban_reason: string | null;
  created_at: string;
};

export function serializeUser(u: typeof users.$inferSelect): SerializedUser {
  return {
    id: u.id,
    email: u.email,
    full_name: u.fullName,
    member_code: u.memberCode,
    role: u.role === "admin" ? "admin" : "member",
    balance: Number((u.balanceCents / 100).toFixed(2)),
    balance_cents: u.balanceCents,
    active_plan_code: u.activePlanCode,
    active_plan_price: Number((u.activePlanPriceCents / 100).toFixed(2)),
    plan_activated_at: u.planActivatedAt ? u.planActivatedAt.toISOString() : null,
    faucetpay_email: u.faucetpayEmail,
    crypto_wallet: u.cryptoWallet,
    telegram_handle: u.telegramHandle,
    referred_by_code: u.referredByCode,
    preferred_lang: u.preferredLang === "en" ? "en" : "fr",
    is_banned: u.isBanned,
    ban_reason: u.banReason,
    created_at: u.createdAt.toISOString(),
  };
}

/**
 * Collect every session token sent by the browser:
 *  - the Authorization: Bearer header (works inside iframes where third-party
 *    cookies are blocked),
 *  - the HTTP-only session cookie.
 */
async function getCandidateTokens(): Promise<string[]> {
  const tokens: string[] = [];

  try {
    const h = await headers();
    const auth = h.get("authorization") || "";
    const match = auth.match(/^Bearer\s+([A-Za-z0-9]+)$/i);
    if (match) tokens.push(match[1]);
  } catch {}

  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (cookieToken && !tokens.includes(cookieToken)) tokens.push(cookieToken);
  } catch {}

  return tokens;
}

export async function createSessionCookie(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(sessions).values({
    token,
    userId,
    expiresAt,
  });

  let isHttps = false;
  try {
    const h = await headers();
    isHttps = (h.get("x-forwarded-proto") || "").split(",")[0].trim() === "https";
  } catch {}

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    // SameSite=None + Secure lets the cookie work inside the embedded preview
    // (iframe). Plain HTTP (local dev) falls back to Lax.
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySessionCookie(): Promise<void> {
  const tokens = await getCandidateTokens();
  if (tokens.length > 0) {
    await db.delete(sessions).where(inArray(sessions.token, tokens));
  }
  try {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
  } catch {}
}

export async function getCurrentUser() {
  const tokens = await getCandidateTokens();
  if (tokens.length === 0) return null;

  const now = new Date();
  for (const token of tokens) {
    const rows = await db
      .select({
        user: users,
        session: sessions,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length > 0) return rows[0].user;
  }
  return null;
}
