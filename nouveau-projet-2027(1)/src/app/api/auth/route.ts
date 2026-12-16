import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, users } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import {
  createSessionCookie,
  destroySessionCookie,
  generateMemberCode,
  getCurrentUser,
  hashPassword,
  serializeUser,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureInitialized();
    const user = await getCurrentUser();
    return NextResponse.json({ user: user ? serializeUser(user) : null });
  } catch (err) {
    console.error("GET /api/auth error:", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la vérification de session." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureInitialized();
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "logout") {
      await destroySessionCookie();
      return NextResponse.json({ ok: true });
    }

    if (action === "login") {
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const password = String(body.password || "");

      if (!email || !password) {
        return NextResponse.json(
          { error: "Veuillez renseigner votre e-mail et votre mot de passe." },
          { status: 400 }
        );
      }

      const [found] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (!found || !verifyPassword(password, found.passwordHash)) {
        return NextResponse.json(
          { error: "Identifiants incorrects. Vérifiez votre e-mail et mot de passe." },
          { status: 401 }
        );
      }

      const token = await createSessionCookie(found.id);
      return NextResponse.json({ user: serializeUser(found), token });
    }

    if (action === "register") {
      const fullName = String(body.full_name || "").trim();
      const email = String(body.email || "")
        .trim()
        .toLowerCase();
      const password = String(body.password || "");
      const walletOrFp = String(body.faucetpay_or_wallet || "").trim();
      const rawRef = String(body.ref_code || "")
        .trim()
        .toUpperCase();
      const preferredLang = body.preferred_lang === "en" ? "en" : "fr";

      if (!fullName || fullName.length < 2) {
        return NextResponse.json(
          { error: "Veuillez saisir votre nom complet." },
          { status: 400 }
        );
      }
      if (!email || !email.includes("@")) {
        return NextResponse.json(
          { error: "Veuillez saisir une adresse e-mail valide." },
          { status: 400 }
        );
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Le mot de passe doit contenir au moins 6 caractères." },
          { status: 400 }
        );
      }

      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing) {
        return NextResponse.json(
          { error: "Cette adresse e-mail est déjà utilisée. Connectez-vous." },
          { status: 409 }
        );
      }

      let validRefCode: string | null = null;
      if (rawRef) {
        const [sponsor] = await db
          .select({ memberCode: users.memberCode })
          .from(users)
          .where(sql`UPPER(${users.memberCode}) = ${rawRef}`)
          .limit(1);
        if (sponsor) {
          validRefCode = sponsor.memberCode;
        }
      }

      // Generate unique member code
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

      const token = await createSessionCookie(created.id);
      return NextResponse.json({ user: serializeUser(created), token });
    }

    if (action === "change_password") {
      const current = await getCurrentUser();
      if (!current) {
        return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
      }
      const newPassword = String(body.new_password || "");
      const minLen = current.role === "admin" ? 8 : 6;
      if (newPassword.length < minLen) {
        return NextResponse.json(
          {
            error: `Le nouveau mot de passe doit contenir au moins ${minLen} caractères.`,
          },
          { status: 400 }
        );
      }

      await db
        .update(users)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(users.id, current.id));

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Action invalide." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/auth error:", err);
    return NextResponse.json(
      { error: "Erreur interne lors de l’authentification." },
      { status: 500 }
    );
  }
}
