import { NextRequest, NextResponse } from "next/server";
import { eq, and, count } from "drizzle-orm";
import { db, users, taskCompletions, transactions } from "@/db";
import { ensureInitialized, getUtcCycleDate } from "@/lib/bootstrap";
import { getCurrentUser, serializeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const todayCycle = getUtcCycleDate();
    const [{ value: todayTasksCount }] = await db
      .select({ value: count() })
      .from(taskCompletions)
      .where(
        and(
          eq(taskCompletions.userId, current.id),
          eq(taskCompletions.cycleDate, todayCycle)
        )
      );

    const [{ value: pendingCount }] = await db
      .select({ value: count() })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, current.id),
          eq(transactions.status, "pending")
        )
      );

    return NextResponse.json({
      ...serializeUser(current),
      today_tasks_count: todayTasksCount,
      pending_requests_count: pendingCount,
    });
  } catch (err) {
    console.error("GET /api/profile error:", err);
    return NextResponse.json({ error: "Erreur chargement profil." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (current.isBanned && current.role !== "admin") {
      return NextResponse.json({ error: "Compte suspendu." }, { status: 403 });
    }

    const body = await req.json();
    const updates: Partial<typeof users.$inferInsert> = {};

    if (typeof body.full_name === "string" && body.full_name.trim()) {
      updates.fullName = body.full_name.trim().slice(0, 80);
    }
    if (typeof body.faucetpay_email === "string") {
      updates.faucetpayEmail = body.faucetpay_email.trim().slice(0, 120);
    }
    if (typeof body.crypto_wallet === "string") {
      updates.cryptoWallet = body.crypto_wallet.trim().slice(0, 140);
    }
    if (typeof body.telegram_handle === "string") {
      updates.telegramHandle = body.telegram_handle.trim().slice(0, 80);
    }
    if (body.preferred_lang === "fr" || body.preferred_lang === "en") {
      updates.preferredLang = body.preferred_lang;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, current.id))
      .returning();

    return NextResponse.json(serializeUser(updated));
  } catch (err) {
    console.error("PUT /api/profile error:", err);
    return NextResponse.json({ error: "Erreur mise à jour profil." }, { status: 500 });
  }
}
