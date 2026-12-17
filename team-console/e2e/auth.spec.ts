import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, isolate, signIn, STAFF } from "./helpers";

test.beforeEach(async ({ page }) => {
  await isolate(page);
});

test("signed-out deep links redirect to the login page", async ({ page }) => {
  for (const route of ["/orders", "/pos", "/menu", "/tables", "/dashboard"]) {
    await page.goto(route);
    await expect(page, `route ${route} must be guarded`).toHaveURL(/\/login/);
  }
});

test("customer accounts are refused by the team console", async ({ page }) => {
  await signIn(page, CUSTOMER);
  await expect(page.getByText("This console is for café team members. Use the customer app to order.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("staff lands on the dashboard with floor tools but no menu management", async ({ page }) => {
  await signIn(page, STAFF);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Orders" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Counter POS" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Menu", exact: true })).toHaveCount(0);
});

test("admin can reach menu management", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New item" })).toBeVisible();
});
