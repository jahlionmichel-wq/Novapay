import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import type { NextResponse } from "next/server";
import { eq, and, gt, inArray } from "drizzle-orm";
import { db, users, sessions } from "@/db";

export const SESSION_COOKIE_NAME = "ht_session_token";
export const TOKEN_HEADER = "x-ht-token";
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

/* ------------------------------------------------------------------ */
/* Session transport                                                   */
/* ------------------------------------------------------------------ */

function isLoopbackHost(host: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/i.test(host);
}

async function getRequestHost(): Promise<string> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-host") || h.get("host") || "")
      .split(",")[0]
      .trim();
  } catch {
    return "";
  }
}

type SessionCookieOptions = {
  httpOnly: true;
  path: "/";
  expires: Date;
  sameSite: "none" | "lax";
  secure: boolean;
  partitioned?: boolean;
};

/**
 * On a public (https) host the app is usually displayed inside an iframe, so
 * the cookie must be SameSite=None + Secure. "Partitioned" keeps it working in
 * browsers that block classic third-party cookies (Safari, Firefox, Chrome
 * with 3rd-party cookies disabled). Loopback (local dev) falls back to Lax.
 */
export async function buildSessionCookieOptions(
  expiresAt: Date
): Promise<SessionCookieOptions> {
  const host = await getRequestHost();
  const publicHost = host !== "" && !isLoopbackHost(host);
  return publicHost
    ? {
        httpOnly: true,
        path: "/",
        expires: expiresAt,
        sameSite: "none",
        secure: true,
        partitioned: true,
      }
    : {
        httpOnly: true,
        path: "/",
        expires: expiresAt,
        sameSite: "lax",
        secure: false,
      };
}

export async function createSession(
  userId: number
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await db.insert(sessions).values({ token, userId, expiresAt });
  return { token, expiresAt };
}

export async function attachSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: Date
): Promise<void> {
  const opts = await buildSessionCookieOptions(expiresAt);
  res.cookies.set(SESSION_COOKIE_NAME, token, opts);
}

export async function clearSessionCookie(res: NextResponse): Promise<void> {
  const opts = await buildSessionCookieOptions(new Date(0));
  res.cookies.set(SESSION_COOKIE_NAME, "", { ...opts, maxAge: 0 });
}

/**
 * Every place the browser may carry the session token:
 *  - x-ht-token header (also filled by the proxy from the `_t` query param),
 *  - Authorization: Bearer header,
 *  - the HTTP-only cookie.
 */
async function getCandidateTokens(): Promise<string[]> {
  const tokens: string[] = [];
  const push = (t: string | null | undefined) => {
    if (t && /^[a-f0-9]{32,128}$/i.test(t) && !tokens.includes(t)) tokens.push(t);
  };

  try {
    const h = await headers();
    push(h.get(TOKEN_HEADER));
    const auth = h.get("authorization") || "";
    const match = auth.match(/^Bearer\s+([A-Za-z0-9]+)$/i);
    if (match) push(match[1]);
  } catch {}

  try {
    const cookieStore = await cookies();
    push(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  } catch {}

  return tokens;
}

export async function destroySessionTokens(): Promise<void> {
  const tokens = await getCandidateTokens();
  if (tokens.length > 0) {
    await db.delete(sessions).where(inArray(sessions.token, tokens));
  }
}

export async function getCurrentUser() {
  const tokens = await getCandidateTokens();
  if (tokens.length === 0) return null;

  const now = new Date();
  for (const token of tokens) {
    const rows = await db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length > 0) return rows[0].user;
  }
  return null;
}
