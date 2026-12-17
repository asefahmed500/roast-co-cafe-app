/** Request plumbing: body parsing, client identity and auth guards. */
import type { Context, MiddlewareHandler, Next } from "hono";
import { bearerToken, userForToken } from "./auth";
import type { UserRow } from "./db";
import { errors } from "./errors";

export type AppEnv = {
  Bindings: CloudflareBindings;
  Variables: { user: UserRow };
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
