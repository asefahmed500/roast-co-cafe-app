/** Loyalty maths shared by the API and both apps. */

export const POINTS_PER_TAKA = 1;

export const TIERS = [
  { name: "Bronze", min: 0 },
  { name: "Silver", min: 500 },
  { name: "Gold", min: 1500 },
  { name: "Platinum", min: 3000 },
] as const;

export function tierFor(points: number): string {
  let tier: string = TIERS[0].name;
  for (const entry of TIERS) if (points >= entry.min) tier = entry.name;
  return tier;
}

/** Points still needed for the next tier, or 0 at the top tier. */
export function pointsToNextTier(points: number): number {
  const next = TIERS.find((entry) => entry.min > points);
  return next ? next.min - points : 0;
}

export const STAMPS_PER_REWARD = 8;

/**
 * Redemption: points are spent in fixed steps and 10 points buy ৳1, so the
 * earn rate (1 point per ৳1) returns roughly 10% of past spend as credit.
 */
export const REDEEM_STEP = 100;
export const TAKA_PER_POINT = 0.1;

export function pointsToTaka(points: number): number {
  return Math.floor(points * TAKA_PER_POINT);
}

/** Largest redeemable amount for a user, capped by the order total. */
export function maxRedeemable(points: number, total: number): number {
  const usable = Math.min(points, Math.floor(total / TAKA_PER_POINT / REDEEM_STEP) * REDEEM_STEP);
  return Math.floor(usable / REDEEM_STEP) * REDEEM_STEP;
}
