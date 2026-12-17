import { expect, test } from "@playwright/test";
import { demoSignIn, isolateRateLimit, onboard, signOut, signUp } from "./helpers/app";

test.beforeEach(async ({ page }) => {
  await isolateRateLimit(page);
});

const protectedRoutes = [
  "/home",
  "/menu",
  "/bag",
  "/profile",
  "/checkout",
  "/order-history",
  "/favorites",
  "/item/caramel-latte",
  "/order/00000000-0000-0000-0000-000000000000",
];

test("every protected route redirects to sign-in when signed out", async ({ page }) => {
  for (const route of protectedRoutes) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page, `route ${route} must be guarded`).toHaveURL(/\/sign-in$/, { timeout: 15_000 });
  }
});

test("a tampered session token signs the user out cleanly", async ({ page }) => {
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.setItem("roastco.session", "deadbeef".repeat(8)));
  await page.goto("/home", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("roastco.session")))
    .toBeNull();
});

test("favourites are per account, not shared between users", async ({ page }) => {
  await onboard(page, "User A");
  await page.getByRole("button", { name: "Caramel Latte", exact: true }).click();
  await page.getByRole("button", { name: "heart" }).click();
  await page.getByRole("button", { name: "back" }).click();
  await signOut(page);

  await signUp(page, { name: "User B" });
  await page.getByRole("button", { name: "Confirm café" }).click();
  await page.getByRole("tab", { name: "profile" }).click();
  await page.getByRole("button", { name: "Favourites" }).click();
  await expect(page.getByText("No favourites yet")).toBeVisible();
});

test("network failure on sign-in surfaces a readable error", async ({ page }) => {
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await page.route("**/api/auth/login", (route) => route.abort());
  await page.getByRole("textbox", { name: "Email address" }).fill("someone@example.com");
  await page.getByRole("textbox", { name: "Password" }).fill("StrongPass123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByText("Cannot reach the server. Check your connection and try again."),
  ).toBeVisible();
});

test("catalog falls back to bundled data with an offline notice", async ({ page }) => {
  await demoSignIn(page);
  await page.route("**/api/menu", (route) => route.abort());
  await page.route("**/api/cafes", (route) => route.abort());
  await page.goto("/home", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Offline menu", { exact: false })).toBeVisible({ timeout: 20_000 });
});
