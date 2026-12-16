import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, supportSettings } from "@/db";
import { ensureInitialized } from "@/lib/bootstrap";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureInitialized();
    const [row] = await db.select().from(supportSettings).limit(1);
    return NextResponse.json(
      row
        ? {
            id: row.id,
            support_label: row.supportLabel,
            support_handle: row.supportHandle,
            support_url: row.supportUrl,
            group_label: row.groupLabel,
            group_url: row.groupUrl,
            support_hours: row.supportHours,
          }
        : null
    );
  } catch (err) {
    console.error("GET /api/support error:", err);
    return NextResponse.json({ error: "Erreur chargement support." }, { status: 500 });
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
    const [existing] = await db.select().from(supportSettings).limit(1);

    const payload = {
      supportLabel: String(body.support_label || "Support Officiel"),
      supportHandle: String(body.support_handle || ""),
      supportUrl: String(body.support_url || ""),
      groupLabel: String(body.group_label || "Groupe VIP"),
      groupUrl: String(body.group_url || ""),
      supportHours: String(body.support_hours || ""),
    };

    const [saved] = existing
      ? await db
          .update(supportSettings)
          .set(payload)
          .where(eq(supportSettings.id, existing.id))
          .returning()
      : await db.insert(supportSettings).values(payload).returning();

    return NextResponse.json({
      id: saved.id,
      support_label: saved.supportLabel,
      support_handle: saved.supportHandle,
      support_url: saved.supportUrl,
      group_label: saved.groupLabel,
      group_url: saved.groupUrl,
      support_hours: saved.supportHours,
    });
  } catch (err) {
    console.error("PUT /api/support error:", err);
    return NextResponse.json({ error: "Erreur sauvegarde support." }, { status: 500 });
  }
}
