import { type Page } from "@playwright/test";

export const ADMIN = { email: "admin@roastco.app", password: "Admin12345!" };
export const STAFF = { email: "staff@roastco.app", password: "Staff12345!" };
export const CUSTOMER = { email: "demo@roastco.app", password: "Demo12345!" };

/** Each test gets its own client IP so auth rate limits never interfere. */
export async function isolate(page: Page): Promise<void> {
  const ip = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": ip });
}

export async function signIn(page: Page, account: { email: string; password: string }): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

let counter = 0;
export const unique = (prefix: string): string =>
  `${prefix} ${Date.now().toString().slice(-6)}${++counter}`;
