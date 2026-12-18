import { asc, eq } from "drizzle-orm";
import { db, vipPlans } from "@/db";

/** Global withdrawal floor, independent of the selected payment channel. */
export const MIN_WITHDRAW_CENTS = 500;

/**
 * The smallest currently active VIP price is the global deposit floor.
 * Read from PostgreSQL on each request so admin price changes take effect
 * immediately without restarting or redeploying the website.
 */
export async function getMinimumVipDepositCents(): Promise<number | null> {
  const [cheapest] = await db
    .select({ priceCents: vipPlans.priceCents })
    .from(vipPlans)
    .where(eq(vipPlans.isActive, true))
    .orderBy(asc(vipPlans.priceCents))
    .limit(1);

  return cheapest?.priceCents ?? null;
}

export function effectiveDepositMinimumCents(
  channelMinimumCents: number,
  vipMinimumCents: number | null
): number {
  return Math.max(channelMinimumCents, vipMinimumCents ?? 0);
}
