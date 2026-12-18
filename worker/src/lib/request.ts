/** Request plumbing: body parsing, client identity and auth guards. */
import type { Context, MiddlewareHandler, Next } from "hono";
import { bearerToken, userForToken } from "./auth";
import type { UserRow } from "./db";
import { errors } from "./errors";

export type AppEnv = {
  Bindings: CloudflareBindings;
  Variables: { user: UserRow; tenantId: string | null };
};

export type AppContext = Context<AppEnv>;

export async function jsonBody(c: AppContext): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw errors.badRequest("Request body must be valid JSON");
  }
}

export function clientIp(c: AppContext): string {
  return (
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "local"
  );
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c: AppContext, next: Next) => {
  const token = bearerToken(c.req.header("Authorization"));
  const user = token ? await userForToken(c.env.DB, token) : null;
  if (!user) throw errors.unauthorized();
  c.set("user", user);
  await next();
};

export function requireRole(...roles: string[]): MiddlewareHandler<AppEnv> {
  return async (c: AppContext, next: Next) => {
    const user = c.get("user");
    if (!user || !roles.includes(user.role)) throw errors.forbidden();
    await next();
  };
}

/**
 * The tenant a request acts for. The platform admin (SaaS operator) has no
 * tenant of their own, so `null` means "every business".
 */
export function tenantScope(c: AppContext): string | null {
  const user = c.get("user");
  if (user.platform_admin === 1) return null;
  return user.tenant_id ?? null;
}

/** Sets the tenant scope for every route of a sub-app. */
export const withTenant: MiddlewareHandler<AppEnv> = async (c: AppContext, next: Next) => {
  c.set("tenantId", tenantScope(c));
  await next();
};

export const requirePlatform: MiddlewareHandler<AppEnv> = async (c: AppContext, next: Next) => {
  if (c.get("user")?.platform_admin !== 1) throw errors.forbidden("Platform admins only");
  await next();
};
