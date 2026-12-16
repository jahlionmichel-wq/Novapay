import { eq, sql } from "drizzle-orm";
import { db, users } from "@/db";
import { generateMemberCode, hashPassword, verifyPassword } from "./auth";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function loginWithPassword(emailRaw: unknown, passwordRaw: unknown) {
  const email = String(emailRaw || "")
    .trim()
    .toLowerCase();
  const password = String(passwordRaw || "");

  if (!email || !password) {
    throw new AuthError(
      "Veuillez renseigner votre e-mail et votre mot de passe.",
      400
    );
  }

  const [found] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!found || !verifyPassword(password, found.passwordHash)) {
    throw new AuthError(
      "Identifiants incorrects. Vérifiez votre e-mail et mot de passe.",
      401
    );
  }

  return found;
}

export async function registerMember(input: {
  full_name?: unknown;
  email?: unknown;
  password?: unknown;
  faucetpay_or_wallet?: unknown;
  ref_code?: unknown;
  preferred_lang?: unknown;
}) {
  const fullName = String(input.full_name || "").trim();
  const email = String(input.email || "")
    .trim()
    .toLowerCase();
  const password = String(input.password || "");
  const walletOrFp = String(input.faucetpay_or_wallet || "").trim();
  const rawRef = String(input.ref_code || "")
    .trim()
    .toUpperCase();
  const preferredLang = input.preferred_lang === "en" ? "en" : "fr";

  if (!fullName || fullName.length < 2) {
    throw new AuthError("Veuillez saisir votre nom complet.");
  }
  if (!email || !email.includes("@")) {
    throw new AuthError("Veuillez saisir une adresse e-mail valide.");
  }
  if (password.length < 6) {
    throw new AuthError("Le mot de passe doit contenir au moins 6 caractères.");
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    throw new AuthError(
      "Cette adresse e-mail est déjà utilisée. Connectez-vous.",
      409
    );
  }

  let validRefCode: string | null = null;
  if (rawRef) {
    const [sponsor] = await db
      .select({ memberCode: users.memberCode })
      .from(users)
      .where(sql`UPPER(${users.memberCode}) = ${rawRef}`)
      .limit(1);
    if (sponsor) validRefCode = sponsor.memberCode;
  }

  let memberCode = generateMemberCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const [clash] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.memberCode, memberCode))
      .limit(1);
    if (!clash) break;
    memberCode = generateMemberCode();
  }

  const isEmailLike = walletOrFp.includes("@");
  const [created] = await db
    .insert(users)
    .values({
      email,
      passwordHash: hashPassword(password),
      fullName,
      memberCode,
      role: "member",
      balanceCents: 0,
      faucetpayEmail: isEmailLike ? walletOrFp : "",
      cryptoWallet: !isEmailLike ? walletOrFp : "",
      referredByCode: validRefCode,
      preferredLang,
    })
    .returning();

  return created;
}
