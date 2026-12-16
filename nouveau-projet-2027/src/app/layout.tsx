import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[#F3F6FC] text-[#11172A] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
