import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db, taskCompletions, vipPlans, users, ledgerEntries } from "@/db";
import { ensureInitialized, getUtcCycleDate } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";
import { DAILY_TASKS } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const cycleDate = getUtcCycleDate();
    const rows = await db
      .select()
      .from(taskCompletions)
      .where(
        and(
          eq(taskCompletions.userId, current.id),
          eq(taskCompletions.cycleDate, cycleDate)
        )
      );

    return NextResponse.json({
      cycle_date: cycleDate,
      completed_codes: rows.map((r) => r.taskCode),
      count: rows.length,
    });
  } catch (err) {
    console.error("GET /api/tasks error:", err);
    return NextResponse.json({ error: "Erreur chargement tâches." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    if (current.isBanned && current.role !== "admin") {
      return NextResponse.json({ error: "Compte suspendu." }, { status: 403 });
    }
    if (!current.activePlanCode) {
      return NextResponse.json(
        { error: "Activez d’abord un palier VIP pour valider les tâches quotidiennes." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const taskCode = String(body.task_code || "").trim();
    const validTask = DAILY_TASKS.find((t) => t.code === taskCode);
    if (!validTask) {
      return NextResponse.json({ error: "Code de tâche invalide." }, { status: 400 });
    }
    const taskLabel = String(body.task_label || validTask.fr).trim().slice(0, 140);

    const [plan] = await db
      .select()
      .from(vipPlans)
      .where(eq(vipPlans.code, current.activePlanCode))
      .limit(1);

    if (!plan) {
      return NextResponse.json({ error: "Palier VIP introuvable." }, { status: 400 });
    }

    const cycleDate = getUtcCycleDate();

    const result = await db.transaction(async (tx) => {
      const todayRows = await tx
        .select()
        .from(taskCompletions)
        .where(
          and(
            eq(taskCompletions.userId, current.id),
            eq(taskCompletions.cycleDate, cycleDate)
          )
        );

      if (todayRows.length >= 10) {
        throw new Error("Quota de 10 tâches atteint pour aujourd’hui. Revenez au prochain cycle.");
      }
      if (todayRows.some((r) => r.taskCode === taskCode)) {
        throw new Error("Cette tâche a déjà été validée aujourd’hui.");
      }

      await tx.insert(taskCompletions).values({
        userId: current.id,
        taskCode,
        taskLabel,
        cycleDate,
        rewardCents: plan.perTaskGainCents,
        planCode: plan.code,
      });

      const [updatedUser] = await tx
        .update(users)
        .set({
          balanceCents: sql`${users.balanceCents} + ${plan.perTaskGainCents}`,
        })
        .where(eq(users.id, current.id))
        .returning();

      await tx.insert(ledgerEntries).values({
        userId: current.id,
        category: "task",
        direction: "credit",
        amountCents: plan.perTaskGainCents,
        description: `Tâche validée (${plan.code}) · ${taskLabel}`,
      });

      return {
        credited: Number((plan.perTaskGainCents / 100).toFixed(2)),
        balance: Number((updatedUser.balanceCents / 100).toFixed(2)),
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur validation tâche.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
