import { expect, type Page } from "@playwright/test";

export const APP_URL = process.env.APP_URL ?? "http://127.0.0.1:8082";
export const CONSOLE_URL = process.env.CONSOLE_URL ?? "http://127.0.0.1:3200";
export const API_URL = process.env.API_URL ?? "http://127.0.0.1:8787";

export const ACCOUNTS = {
  customer: { email: "maya@roastco.app", password: "Password123!" },
  staff: { email: "staff@roastco.app", password: "Password123!" },
  admin: { email: "admin@roastco.app", password: "Password123!" },
  platform: { email: "platform@roastco.app", password: "Password123!" },
  harbor: { email: "harbor@roastco.app", password: "Password123!" },
};

/**
 * The Worker rate-limits per CF-Connecting-IP (which Cloudflare overwrites in
 * production). Each test gets its own fake IP so runs never throttle each other.
 */
export async function isolateRateLimit(page: Page): Promise<void> {
  const ip = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": ip });
}

/**
 * Collects real browser problems: uncaught exceptions, console errors and
 * failed network requests. Assert it is empty at the end of a flow.
 */
export function watchForErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    // The response listener below reports these with their URL and status.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(`console error: ${message.text()}`);
    }
  });
  page.on("requestfailed", (request) => {
    const url = request.url();
    const reason = request.failure()?.errorText ?? "";
    // Aborted prefetches / in-flight polls on navigation are normal churn.
    if (url.includes("favicon") || reason.includes("ERR_ABORTED")) return;
    errors.push(`request failed: ${request.method()} ${url} (${reason || "?"})`);
  });
  page.on("response", (response) => {
    const status = response.status();
    if (status >= 400) {
      errors.push(`response ${status}: ${response.request().method()} ${response.url()}`);
    }
  });
  return errors;
}

/** Skip onboarding and land on the sign-in screen of the customer app. */
export async function openCustomerSignIn(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("roastco.welcome", "1"));
  await page.goto(`${APP_URL}/sign-in`);
  await expect(page.getByText("Welcome back", { exact: false })).toBeVisible();
}

/** Demo sign-in straight from the sign-in screen, then pick the first café. */
export async function signInCustomerDemo(page: Page): Promise<void> {
  await openCustomerSignIn(page);
  await page.getByText("Explore demo account").click();
  const picker = page.getByText("Pick your café");
  const home = page.getByText("Popular");
  await expect(picker.or(home).first()).toBeVisible();
  if (await picker.isVisible()) {
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
  }
  await expect(home).toBeVisible();
}

/** Sign a team member into the web console and wait for the dashboard. */
export async function signInConsole(page: Page, email: string): Promise<void> {
  await page.goto(`${CONSOLE_URL}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(ACCOUNTS.staff.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

/** No horizontal overflow at the current viewport. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
}

type ApiOptions = { headers?: Record<string, string> };

/**
 * Wraps the Playwright request fixture with a per-client fake IP, matching the
 * browser helper so API tests never share a rate-limit bucket.
 */
export function apiClient(request: import("@playwright/test").APIRequestContext) {
  const ip = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  const headers = (extra?: Record<string, string>) => ({ "CF-Connecting-IP": ip, ...extra });
  return {
    get: (path: string, options: ApiOptions = {}) =>
      request.get(`${API_URL}${path}`, { headers: headers(options.headers) }),
    post: (path: string, data?: unknown, options: ApiOptions = {}) =>
      request.post(`${API_URL}${path}`, { headers: headers(options.headers), data }),
    put: (path: string, data?: unknown, options: ApiOptions = {}) =>
      request.put(`${API_URL}${path}`, { headers: headers(options.headers), data }),
    patch: (path: string, data?: unknown, options: ApiOptions = {}) =>
      request.patch(`${API_URL}${path}`, { headers: headers(options.headers), data }),
    delete: (path: string, options: ApiOptions = {}) =>
      request.delete(`${API_URL}${path}`, { headers: headers(options.headers) }),
  };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function loginApi(
  client: ReturnType<typeof apiClient>,
  account: { email: string; password: string },
): Promise<string> {
  const response = await client.post("/api/auth/login", account);
  expect(response.status()).toBe(200);
  return ((await response.json()) as { token: string }).token;
}

/** A brand-new customer per test, so order limits never throttle a rerun. */
export async function registerCustomer(client: ReturnType<typeof apiClient>): Promise<string> {
  const response = await client.post("/api/auth/register", {
    name: "QA Runner",
    email: `qa-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`,
    password: "Password123!",
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { token: string }).token;
}
