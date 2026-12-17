/** Shared Hono context, auth middleware and request helpers. */
import { createMiddleware } from "hono/factory";
import { bearerToken, userFromToken } from "./auth";
import { errors } from "./errors";
import type { UserRow } from "./db";

export type Variables = { user: UserRow | null };
export type AppEnv = { Bindings: CloudflareBindings; Variables: Variables };

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = bearerToken(c.req.header("Authorization"));
  if (!token) throw errors.unauthorized();
  const user = await userFromToken(c.env.DB, token);
  if (!user) throw errors.unauthorized("Your session has expired. Please sign in again.");
  c.set("user", user);
  await next();
});

/** Use after requireAuth: rejects anyone whose role is not listed. */
export const requireRole = (...roles: string[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get("user");
    if (!user) throw errors.unauthorized();
    if (!roles.includes(user.role)) throw errors.forbidden("This area is for café team members only");
    await next();
  });

export function clientIp(c: {
  req: { header: (name: string) => string | undefined };
}): string {
  return c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ?? "unknown";
}

/** Malformed JSON is a client error, never a 500. */
export async function jsonBody(c: { req: { json: () => Promise<unknown> } }): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw errors.badRequest("Malformed JSON body");
  }
}
