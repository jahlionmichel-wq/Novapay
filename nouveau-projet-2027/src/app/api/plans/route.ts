import { NextRequest, NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { db, vipPlans, users, ledgerEntries } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function serializePlan(p: typeof vipPlans.$inferSelect) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    tranche: p.tranche,
    tranche_label_fr: p.trancheLabelFr,
    tranche_label_en: p.trancheLabelEn,
    price: Number((p.priceCents / 100).toFixed(2)),
    price_cents: p.priceCents,
    daily_gain: Number((p.dailyGainCents / 100).toFixed(2)),
    daily_gain_cents: p.dailyGainCents,
    per_task_gain: Number((p.perTaskGainCents / 100).toFixed(2)),
    per_task_gain_cents: p.perTaskGainCents,
    tasks_per_day: p.tasksPerDay,
    duration_days: p.durationDays,
    badge: p.badge,
    sort_order: p.sortOrder,
    is_active: p.isActive,
  };
}

export async function GET(req: NextRequest) {
  try {
    await ensureInitialized();
    const scope = req.nextUrl.searchParams.get("scope");
    const rows = await db
      .select()
      .from(vipPlans)
      .orderBy(asc(vipPlans.sortOrder));

    const filtered = scope === "admin" ? rows : rows.filter((r) => r.isActive);
    return NextResponse.json(filtered.map(serializePlan));
  } catch (err) {
    console.error("GET /api/plans error:", err);
    return NextResponse.json({ error: "Erreur chargement des plans VIP." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Veuillez vous connecter." }, { status: 401 });
    }
    if (current.isBanned && current.role !== "admin") {
      return NextResponse.json({ error: "Compte suspendu." }, { status: 403 });
    }

    const body = await req.json();
    const planCode = String(body.planCode || "").trim().toUpperCase();

    const [plan] = await db
      .select()
      .from(vipPlans)
      .where(eq(vipPlans.code, planCode))
      .limit(1);

    if (!plan || !plan.isActive) {
      return NextResponse.json({ error: "Palier VIP introuvable ou inactif." }, { status: 404 });
    }

    if (current.activePlanCode === plan.code) {
      return NextResponse.json(
        { error: "Ce palier VIP est déjà actif sur votre compte." },
        { status: 400 }
      );
    }

    const result = await db.transaction(async (tx) => {
      const [freshUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, current.id))
        .limit(1);

      if (!freshUser || freshUser.balanceCents < plan.priceCents) {
        throw new Error(
          `Solde insuffisant ($${(freshUser?.balanceCents ?? 0) / 100}). Effectuez d’abord un dépôt Crypto ou FaucetPay.`
        );
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          balanceCents: sql`${users.balanceCents} - ${plan.priceCents}`,
          activePlanCode: plan.code,
          activePlanPriceCents: plan.priceCents,
          planActivatedAt: new Date(),
        })
        .where(eq(users.id, current.id))
        .returning();

      await tx.insert(ledgerEntries).values({
        userId: current.id,
        category: "plan",
        direction: "debit",
        amountCents: plan.priceCents,
        description: `Activation du palier VIP ${plan.code} · ${plan.name}`,
      });

      return updatedUser;
    });

    return NextResponse.json({
      ok: true,
      active_plan_code: result.activePlanCode,
      balance: Number((result.balanceCents / 100).toFixed(2)),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur activation plan VIP.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      return NextResponse.json({ error: "Accès réservé à l’administrateur." }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const price = Number(body.price);
    const dailyGain = Number(body.daily_gain);
    const durationDays = Number(body.duration_days || 160);
    const isActive = Boolean(body.is_active ?? true);

    if (!Number.isFinite(id) || !Number.isFinite(price) || price <= 0 || !Number.isFinite(dailyGain) || dailyGain < 0) {
      return NextResponse.json({ error: "Valeurs invalides." }, { status: 400 });
    }

    const priceCents = Math.round(price * 100);
    const dailyGainCents = Math.round(dailyGain * 100);
    const perTaskGainCents = Math.max(1, Math.round(dailyGainCents / 10));

    const [updated] = await db
      .update(vipPlans)
      .set({
        priceCents,
        dailyGainCents,
        perTaskGainCents,
        durationDays: Math.max(1, Math.round(durationDays)),
        isActive,
      })
      .where(eq(vipPlans.id, id))
      .returning();

    return NextResponse.json(serializePlan(updated));
  } catch (err) {
    console.error("PUT /api/plans error:", err);
    return NextResponse.json({ error: "Erreur sauvegarde palier VIP." }, { status: 500 });
  }
}
