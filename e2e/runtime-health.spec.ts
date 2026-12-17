import { expect, test } from "@playwright/test";
import { isolateRateLimit, uniqueEmail, watchConsole } from "./helpers/app";

test.beforeEach(async ({ page }) => {
  await isolateRateLimit(page);
});

test("full customer journey produces no runtime errors", async ({ page }) => {
  const watcher = watchConsole(page);

  // Onboarding → sign-up.
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Coffee, your", { exact: false })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Order ahead", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Create account" }).click();

  await page.getByRole("textbox", { name: "Full name" }).fill("Journey QA");
  await page.getByRole("textbox", { name: "Email address" }).fill(uniqueEmail("journey"));
  await page.getByRole("textbox", { name: "Password" }).fill("StrongPass123!");
  await page.getByRole("button", { name: "Create account" }).click();

  // Café selection.
  await page.getByRole("radio", { name: /Banani/ }).click();
  await page.getByRole("button", { name: "Confirm café" }).click();
  await expect(page.getByText(/Good (morning|afternoon|evening)/)).toBeVisible();

  // Home → menu → item detail → bag.
  await page.getByRole("button", { name: "bell" }).click();
  await expect(page.getByText("Order updates")).toBeVisible();
  await page.getByRole("button", { name: "bell" }).click();

  await page.getByRole("tab", { name: "menu" }).click();
  await page.getByRole("button", { name: "Cold", exact: true }).click();
  await page.getByRole("button", { name: "Iced Latte", exact: true }).click();
  await page.getByRole("button", { name: "L · 450ml" }).click();
  await page.getByRole("button", { name: "Almond" }).click();
  await page.getByRole("button", { name: /Add to bag · ৳\d+/ }).click();

  // Checkout → order tracking.
  await page.getByRole("button", { name: /^Checkout · / }).click();
  await page.getByRole("button", { name: "Dine-in" }).click();
  await page.getByRole("radio", { name: "Cash at counter" }).click();
  await page.getByRole("button", { name: /^Place order · / }).click();
  await expect(page.getByText(/Order #\d+/)).toBeVisible();
  await expect(page.getByText("Order received")).toBeVisible();

  // History, profile, favourites.
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByRole("tab", { name: "profile" }).click();
  await page.getByRole("button", { name: "Order history" }).click();
  await expect(page.getByText(/Order #\d+/).first()).toBeVisible();
  await page.getByRole("button", { name: "back" }).click();
  await page.getByRole("button", { name: "Favourites" }).click();
  await expect(page.getByText("No favourites yet")).toBeVisible();

  watcher.stop();
  expect(watcher.errors).toEqual([]);
});
