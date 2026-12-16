import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import {
  attachSessionCookie,
  clearSessionCookie,
  createSession,
  destroySessionTokens,
  getCurrentUser,
  hashPassword,
  serializeUser,
} from "@/lib/auth";
import { AuthError, loginWithPassword, registerMember } from "@/lib/authActions";
import { logRequest } from "@/lib/reqlog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  logRequest("api  GET  /api/auth", req.headers);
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
  let action = "";
  try {
    await ensureInitialized();
    const body = await req.json().catch(() => ({}));
    action = String(body.action || "");
    logRequest(`api  POST /api/auth action=${action || "?"}`, req.headers);

    if (action === "logout") {
      await destroySessionTokens();
      const res = NextResponse.json({ ok: true });
      await clearSessionCookie(res);
      return res;
    }

    if (action === "login" || action === "register") {
      const user =
        action === "login"
          ? await loginWithPassword(body.email, body.password)
          : await registerMember(body);

      const { token, expiresAt } = await createSession(user.id);
      const res = NextResponse.json({ user: serializeUser(user), token });
      await attachSessionCookie(res, token, expiresAt);
      return res;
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
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(`POST /api/auth (${action}) error:`, err);
    return NextResponse.json(
      { error: "Erreur interne lors de l’authentification." },
      { status: 500 }
    );
  }
}
