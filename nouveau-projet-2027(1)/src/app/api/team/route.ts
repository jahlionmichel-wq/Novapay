import { NextResponse } from "next/server";
import { and, desc, eq, inArray, sum } from "drizzle-orm";
import { db, users, ledgerEntries } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type TeamMemberItem = {
  id: number;
  full_name: string;
  member_code: string;
  active_plan_code: string | null;
  created_at: string;
};

function mapMember(u: typeof users.$inferSelect): TeamMemberItem {
  return {
    id: u.id,
    full_name: u.fullName,
    member_code: u.memberCode,
    active_plan_code: u.activePlanCode,
    created_at: u.createdAt.toISOString(),
  };
}

export async function GET() {
  try {
    await ensureInitialized();
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const l1Rows = await db
      .select()
      .from(users)
      .where(eq(users.referredByCode, current.memberCode))
      .orderBy(desc(users.createdAt));

    const l1Codes = l1Rows.map((u) => u.memberCode);
    const l2Rows =
      l1Codes.length > 0
        ? await db
            .select()
            .from(users)
            .where(inArray(users.referredByCode, l1Codes))
            .orderBy(desc(users.createdAt))
        : [];

    const l2Codes = l2Rows.map((u) => u.memberCode);
    const l3Rows =
      l2Codes.length > 0
        ? await db
            .select()
            .from(users)
            .where(inArray(users.referredByCode, l2Codes))
            .orderBy(desc(users.createdAt))
        : [];

    const [{ totalBonusCents }] = await db
      .select({ totalBonusCents: sum(ledgerEntries.amountCents) })
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.userId, current.id),
          eq(ledgerEntries.category, "referral"),
          eq(ledgerEntries.direction, "credit")
        )
      );

    return NextResponse.json({
      total_bonus: Number(((Number(totalBonusCents || 0)) / 100).toFixed(2)),
      levels: {
        l1: l1Rows.map(mapMember),
        l2: l2Rows.map(mapMember),
        l3: l3Rows.map(mapMember),
      },
    });
  } catch (err) {
    console.error("GET /api/team error:", err);
    return NextResponse.json({ error: "Erreur chargement équipe." }, { status: 500 });
  }
}
