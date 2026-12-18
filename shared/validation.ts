import { z } from "zod";

/**
 * Request-body schemas shared by the Worker (enforcement) and the apps (form
 * validation). Issues are mapped to form fields by `path`.
 */

const email = z.email("Enter a valid email").max(160).transform((value) => value.toLowerCase().trim());
const password = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(72),
});

export const cartLineSchema = z.object({
  id: z.string().min(1).max(80),
  qty: z.number().int().min(0).max(99),
  note: z.string().max(160).default(""),
  options: z
    .object({
      size: z.enum(["S", "M", "L"]).optional(),
      milk: z.enum(["Whole", "Oat", "Almond"]).optional(),
    })
    .optional(),
});

export const cartSchema = z.object({
  lines: z.array(cartLineSchema).max(50),
  promoCode: z.string().max(40).nullable().optional(),
});

export const orderBaseSchema = z.object({
  cafeId: z.string().min(1).max(80),
  mode: z.enum(["pickup", "dine"]),
  payment: z.enum(["bkash", "nagad", "card", "cash"]),
  timeSlot: z.string().max(20).default("ASAP"),
  items: z.array(cartLineSchema).min(1, "Your bag is empty").max(50),
  promoCode: z.string().max(40).optional(),
  tableId: z.string().max(80).optional(),
  idempotencyKey: z.string().max(80).optional(),
  note: z.string().trim().max(200, "Keep the note under 200 characters").optional(),
  redeemPoints: z.number().int().min(0).max(100_000).optional(),
});

export const createOrderSchema = orderBaseSchema;

export const staffOrderSchema = orderBaseSchema.extend({
  customerEmail: z.string().max(160).optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(["received", "brewing", "ready", "picked_up", "cancelled"]),
});

export const orderPaymentUpdateSchema = z.object({
  paid: z.boolean(),
});

export const staffMemberSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.email("Enter a valid email").max(160).transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  role: z.enum(["staff", "admin"]),
  cafeId: z.string().max(80).nullable().optional(),
});

export const staffMemberUpdateSchema = z.object({
  active: z.boolean(),
});

export const availabilitySchema = z.object({
  cafeId: z.string().min(1).max(80),
  available: z.boolean(),
});

export const promoCreateSchema = z.object({
  code: z.string().trim().min(2, "Enter a code").max(40).transform((value) => value.toUpperCase()),
  percent: z.number().int().min(1, "1–100%").max(100, "1–100%"),
  cafeId: z.string().max(80).nullable().optional(),
  active: z.boolean().optional(),
});

export const promoUpdateSchema = z.object({
  percent: z.number().int().min(1).max(100).optional(),
  cafeId: z.string().max(80).nullable().optional(),
  active: z.boolean().optional(),
});

export const tenantSchema = z.object({
  name: z.string().trim().min(2, "Enter the business name").max(80),
});

export const branchSchema = z.object({
  tenantId: z.string().min(1).max(80),
  name: z.string().trim().min(2, "Enter the outlet name").max(80),
  address: z.string().trim().max(160).optional(),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2, "Enter an item name").max(80),
  description: z.string().trim().min(2, "Enter a short description").max(240),
  price: z.number().int().min(1, "Enter a price").max(100_000),
  category: z.enum(["Hot", "Cold", "Bakery", "Tea"]),
  illustration: z.enum(["cup", "iced", "croi", "cake", "bean"]).optional(),
  rating: z.number().min(0).max(5).optional(),
  reviews: z.number().int().min(0).max(1_000_000).optional(),
  minutes: z.number().int().min(1).max(120).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  /** Context for platform admins: which outlet's business the item belongs to. */
  cafeId: z.string().max(80).optional(),
});

export const menuItemUpdateSchema = menuItemSchema.partial();

export const tableSchema = z.object({
  cafeId: z.string().min(1).max(80),
  label: z.string().trim().min(1, "Enter a table name").max(40),
  seats: z.number().int().min(1).max(30).optional(),
});

export const tableUpdateSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  seats: z.number().int().min(1).max(30).optional(),
  active: z.boolean().optional(),
});
