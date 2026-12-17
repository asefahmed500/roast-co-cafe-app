/** Fixed-window rate limiting backed by D1 (one row per key). */
import { first, run } from "./db";

async function current(db: D1Database, key: string, windowMs: number): Promise<number> {
  const row = await first<{ count: number; window_start: number }>(
    db,
    "SELECT count, window_start FROM rate_limits WHERE key = ?",
    [key],
  );
  if (!row || Date.now() - row.window_start > windowMs) return 0;
  return row.count;
}

async function bump(db: D1Database, key: string, windowMs: number): Promise<void> {
  const now = Date.now();
  await run(
    db,
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN excluded.window_start - rate_limits.window_start > ? THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN excluded.window_start - rate_limits.window_start > ? THEN excluded.window_start ELSE rate_limits.window_start END`,
    [key, now, windowMs, windowMs],
  );
}

/** General-purpose limiter: every hit counts (register, cart, orders…). */
export async function allow(
  db: D1Database,
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  if ((await current(db, key, windowMs)) >= limit) return false;
  await bump(db, key, windowMs);
  return true;
}

/**
 * Failure-only limiter for sign-in: repeated *successful* logins by several
 * staff on one café network must never lock each other out, but a password
 * guessing loop on one account still stops after `limit` failures.
 */
export async function tooManyFailures(
  db: D1Database,
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  return (await current(db, key, windowMs)) >= limit;
}

export async function recordFailure(db: D1Database, key: string, windowMs: number): Promise<void> {
  await bump(db, key, windowMs);
}

export async function clearFailures(db: D1Database, key: string): Promise<void> {
  await run(db, "DELETE FROM rate_limits WHERE key = ?", [key]);
}
