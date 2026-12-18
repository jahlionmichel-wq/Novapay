const DAY_MS = 24 * 60 * 60 * 1000;

/** A VIP tier allows withdrawals only while it is active and within its cycle. */
export function hasValidVipForWithdrawal(
  activatedAt: Date | string | null,
  durationDays: number,
  isActive: boolean,
  now = Date.now()
): boolean {
  if (!isActive || !activatedAt || !Number.isFinite(durationDays) || durationDays <= 0) {
    return false;
  }
  const startedAt = new Date(activatedAt).getTime();
  return (
    Number.isFinite(startedAt) &&
    startedAt <= now &&
    now < startedAt + durationDays * DAY_MS
  );
}
