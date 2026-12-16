import { NextRequest, NextResponse } from "next/server";
import { ensureInitialized } from "@/lib/bootstrap";
import { attachSessionCookie, createSession } from "@/lib/auth";
import { AuthError, loginWithPassword, registerMember } from "@/lib/authActions";
import { logRequest } from "@/lib/reqlog";

export const dynamic = "force-dynamic";

/**
 * Navigation-based login/registration fallback.
 *
 * A classic <form method="POST"> submission is a page navigation, so it goes
 * through exactly the same path as loading the login page itself. It is used
 * automatically by the login page when fetch()-based calls are blocked by the
 * hosting environment (gateway, sandboxed iframe, ...).
 */
function redirectTo(location: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { Location: location } });
}

function backToLogin(message: string): NextResponse {
  return redirectTo(`/login?error=${encodeURIComponent(message)}`);
}

export async function GET() {
  return redirectTo("/login");
}

export async function POST(req: NextRequest) {
  logRequest("form POST /api/auth/form", req.headers);
  try {
    await ensureInitialized();

    const fd = await req.formData();
    const field = (name: string) => {
      const v = fd.get(name);
      return typeof v === "string" ? v : "";
    };
    const action = field("action") || "login";

    const user =
      action === "register"
        ? await registerMember({
            full_name: field("full_name"),
            email: field("email"),
            password: field("password"),
            faucetpay_or_wallet: field("faucetpay_or_wallet"),
            ref_code: field("ref_code"),
            preferred_lang: field("preferred_lang"),
          })
        : await loginWithPassword(field("email"), field("password"));

    const { token, expiresAt } = await createSession(user.id);
    const target = user.role === "admin" ? "/admin" : "/";
    // `_t` lets the very first render know the session even when the browser
    // refuses to store cookies / localStorage for the embedded preview.
    const res = redirectTo(`${target}?_t=${encodeURIComponent(token)}`);
    await attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    if (err instanceof AuthError) return backToLogin(err.message);
    console.error("POST /api/auth/form error:", err);
    return backToLogin("Erreur interne lors de l’authentification. Réessayez.");
  }
}
