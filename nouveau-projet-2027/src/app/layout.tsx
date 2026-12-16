import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { Sora, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser, serializeUser, type SerializedUser } from "@/lib/auth";
import { logRequest } from "@/lib/reqlog";
import "./globals.css";

export const dynamic = "force-dynamic";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sora",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "NOVA PAY — Espace Membre VIP · Solde $ · Crypto & FaucetPay",
  description:
    "Plateforme membre VIP avec solde en dollars ($), tâches quotidiennes, parrainage 3 niveaux et paiements Crypto (USDT, TRX, LTC) & FaucetPay.",
};

/**
 * Resolve the session on the server for the very first render, so the app is
 * already authenticated when the HTML arrives (no dependency on a client-side
 * fetch succeeding). Never throws: a DB hiccup must not take the site down.
 */
async function resolveInitialUser(): Promise<SerializedUser | null> {
  try {
    const h = await headers();
    logRequest(`page ${h.get("x-ht-path") || "?"}`, h);
    await ensureInitialized();
    const user = await getCurrentUser();
    return user ? serializeUser(user) : null;
  } catch (err) {
    console.error("resolveInitialUser error:", err);
    return null;
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const initialUser = await resolveInitialUser();

  return (
    <html lang="fr" className={`${sora.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#070B1A] text-slate-100 antialiased">
        <AuthProvider initialUser={initialUser}>{children}</AuthProvider>
      </body>
    </html>
  );
}
