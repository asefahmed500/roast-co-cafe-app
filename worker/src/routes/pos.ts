/**
 * Machine-to-machine POS intake.
 *
 * A real POS terminal (Square, Toast, a custom till…) posts orders here with a
 * shared key. Configure it with `wrangler secret put POS_API_KEY`; when the key
 * is empty the endpoint is disabled. Provider-specific webhooks (Square etc.)
 * would be adapted into this same payload shape and mounted beside it.
 */
import { Hono } from "hono";
import { staffOrderSchema } from "../../../shared/validation";
import { first, type UserRow } from "../lib/db";
import { ApiError, errors, parseOrThrow } from "../lib/errors";
import { jsonBody, type AppEnv } from "../lib/request";
import { createOrder } from "../lib/orders";

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const pos = new Hono<AppEnv>();

pos.use("*", async (c, next) => {
  const configured = c.env.POS_API_KEY ?? "";
  if (!configured) throw new ApiError(503, "POS_DISABLED", "POS integration is not configured on this server");
  const provided = c.req.header("X-POS-Key") ?? "";
  const [expectedHash, providedHash] = await Promise.all([digest(configured), digest(provided)]);
  if (!constantTimeEqual(expectedHash, providedHash)) throw errors.unauthorized("Invalid POS key");
  await next();
});

pos.post("/orders", async (c) => {
  const input = parseOrThrow(staffOrderSchema, await jsonBody(c));
  const customer = input.customerEmail
    ? await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE email = ?", [input.customerEmail.toLowerCase().trim()])
    : await first<UserRow>(c.env.DB, "SELECT * FROM users WHERE id = 'walk-in'", []);
  if (!customer) {
    throw errors.badRequest("No customer account with that email", [
      { path: "customerEmail", message: "Unknown customer" },
    ]);
  }
  const order = await createOrder(c.env.DB, customer.id, input, {
    awardLoyalty: customer.id !== "walk-in",
    source: "pos",
  });
  return c.json(order, 201);
});

export default pos;
