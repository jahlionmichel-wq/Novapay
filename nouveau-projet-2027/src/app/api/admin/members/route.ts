import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db, users, ledgerEntries } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser, serializeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const rows = await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt));

    return NextResponse.json(rows.map(serializeUser));
  } catch (err) {
    console.error("GET /api/admin/members error:", err);
    return NextResponse.json({ error: "Erreur chargement membres." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current || current.role !== "admin") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    const body = await req.json();
    const userId = Number(body.user_id);
    const action = String(body.action || "");

    if (!Number.isFinite(userId)) {
      return NextResponse.json({ error: "ID utilisateur invalide." }, { status: 400 });
    }

    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "Membre introuvable." }, { status: 404 });
    }

    if (action === "ban" || action === "unban") {
      if (target.role === "admin") {
        return NextResponse.json(
          { error: "Impossible de bannir un compte administrateur." },
          { status: 400 }
        );
      }

      const [updated] = await db
        .update(users)
        .set({
          isBanned: action === "ban",
          banReason:
            action === "ban"
              ? String(
                  body.reason ||
                    "Votre compte a été suspendu par l’administrateur."
                )
              : null,
        })
        .where(eq(users.id, target.id))
        .returning();

      return NextResponse.json(serializeUser(updated));
    }

    if (action === "adjust_balance") {
      const amount = Number(body.amount);
      const direction = body.direction === "debit" ? "debit" : "credit";
      const reason = String(
        body.reason ||
          (direction === "credit"
            ? "Crédit manuel administrateur"
            : "Débit manuel administrateur")
      ).trim();

      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Montant en dollars ($) invalide." },
          { status: 400 }
        );
      }

      const amountCents = Math.round(amount * 100);

      const updatedUser = await db.transaction(async (tx) => {
        const [fresh] = await tx
          .select()
          .from(users)
          .where(eq(users.id, target.id))
          .limit(1);

        if (!fresh) throw new Error("Membre introuvable.");

        const newBalanceCents =
          direction === "credit"
            ? fresh.balanceCents + amountCents
            : Math.max(0, fresh.balanceCents - amountCents);

        const actualDelta = Math.abs(newBalanceCents - fresh.balanceCents);

        const [saved] = await tx
          .update(users)
          .set({ balanceCents: newBalanceCents })
          .where(eq(users.id, target.id))
          .returning();

        if (actualDelta > 0) {
          await tx.insert(ledgerEntries).values({
            userId: target.id,
            category: "admin",
            direction,
            amountCents: actualDelta,
            description: `${reason} (Admin)`,
          });
        }

        return saved;
      });

      return NextResponse.json(serializeUser(updatedUser));
    }

    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur opération admin.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
