import { expect, type ConsoleMessage, type Page } from "@playwright/test";

export const PASSWORD = "StrongPass123!";

let counter = 0;

export const uniqueEmail = (prefix = "qa"): string =>
  `${prefix}-${Date.now()}-${++counter}-${Math.floor(Math.random() * 10_000)}@example.com`;

/** Each test uses its own client IP so auth rate limits never interfere. */
export async function isolateRateLimit(page: Page): Promise<void> {
  const ip = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": ip });
}

export type ConsoleWatcher = {
  errors: string[];
  warnings: string[];
  stop: () => void;
};

/** Collects browser console errors and uncaught exceptions for a page. */
export function watchConsole(page: Page): ConsoleWatcher {
  const errors: string[] = [];
  const warnings: string[] = [];
  const onConsole = (message: ConsoleMessage) => {
    const text = message.text();
    if (message.type() === "error") errors.push(text);
    else if (message.type() === "warning") warnings.push(text);
  };
  const onPageError = (error: Error) => errors.push(`Uncaught exception: ${error.message}`);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  return {
    errors,
    warnings,
    stop: () => {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
    },
  };
}

export async function signUp(
  page: Page,
  options: { name?: string; email?: string } = {},
): Promise<string> {
  const email = options.email ?? uniqueEmail("signup");
  await page.goto("/sign-up", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Full name" }).fill(options.name ?? "QA Tester");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Pick your café")).toBeVisible();
  return email;
}

export async function confirmCafe(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Confirm café" }).click();
  await expect(page.getByText(/Good (morning|afternoon|evening)/)).toBeVisible();
}

/** Registers a fresh account and lands on Home. */
export async function onboard(page: Page, name?: string): Promise<string> {
  const email = await signUp(page, { name });
  await confirmCafe(page);
  return email;
}

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Pick your café")).toBeVisible();
}

export async function demoSignIn(page: Page): Promise<void> {
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Explore demo account" }).click();
  await expect(page.getByRole("tab", { name: "home" })).toBeVisible();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "profile" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Welcome", { exact: false })).toBeVisible();
}

/** Adds the first popular drink from Home, then places an order via Bag → Checkout. */
export async function placeOrder(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  await page.getByRole("tab", { name: "bag" }).click();
  await page.getByRole("button", { name: /^Checkout · / }).click();
  await page.getByRole("button", { name: /^Place order · / }).click();
  await expect(page.getByText(/Order #\d+/)).toBeVisible();
}
