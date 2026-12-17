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
