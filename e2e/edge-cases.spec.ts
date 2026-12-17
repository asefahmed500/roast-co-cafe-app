import { expect, test } from "@playwright/test";
import { isolateRateLimit, onboard, watchConsole } from "./helpers/app";

test.beforeEach(async ({ page }) => {
  await isolateRateLimit(page);
});

test("cart keeps separate lines for the same drink with different options, through a refresh", async ({ page }) => {
  const watcher = watchConsole(page);
  await onboard(page);

  // One default Caramel Latte (M · Whole) from Home…
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  // …and two L · Oat ones from the product detail.
  await page.getByRole("button", { name: "Caramel Latte", exact: true }).click();
  await page.getByRole("button", { name: "L · 450ml" }).click();
  await page.getByRole("button", { name: "Oat", exact: true }).click();
  await page.getByRole("button", { name: /Add to bag · ৳\d+/ }).click();

  await expect(page.getByText("M · Whole milk")).toBeVisible();
  await expect(page.getByText("L · Oat milk")).toBeVisible();
  // 1 × 260 + 2 × 330 (L +40, Oat +30).
  await expect(page.getByText("৳920", { exact: true }).first()).toBeVisible();

  // Increasing only the second line (2 → 3) must not touch the first one.
  await page.getByRole("button", { name: "Increase quantity" }).nth(1).click();
  await expect(page.getByText("৳1250", { exact: true }).first()).toBeVisible();

  // The server-side cart must keep both option lines after a reload.
  await page.reload();
  await expect(page.getByText("M · Whole milk")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("L · Oat milk")).toBeVisible();
  await expect(page.getByText("৳1250", { exact: true }).first()).toBeVisible();

  watcher.stop();
  expect(watcher.errors).toEqual([]);
});

test("promo codes validate, apply and can be removed", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  await page.getByRole("tab", { name: "bag" }).click();

  await page.getByRole("textbox", { name: "Promo code" }).fill("NOPE123");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("That code isn't valid. Try COFFEE10.")).toBeVisible();

  await page.getByRole("textbox", { name: "Promo code" }).fill("coffee10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("COFFEE10 · 10% off")).toBeVisible();
  await expect(page.getByText("−৳26")).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("textbox", { name: "Promo code" })).toBeVisible();
  await expect(page.getByText("COFFEE10 · 10% off")).toHaveCount(0);
});

test("decreasing a line to zero removes it and shows the empty state", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  await page.getByRole("tab", { name: "bag" }).click();
  await expect(page.getByText("Your bag (1)")).toBeVisible();

  await page.getByRole("button", { name: "Decrease quantity" }).click();
  await expect(page.getByText("Your bag is empty")).toBeVisible();
});

test("unknown menu item shows a recoverable state instead of a wrong product", async ({ page }) => {
  await onboard(page);
  await page.goto("/item/not-a-real-item", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Item unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Browse menu" }).click();
  await expect(page.getByText("Hot coffee")).toBeVisible();
});

test("unknown order id shows the error state with retry", async ({ page }) => {
  await onboard(page);
  await page.goto("/order/00000000-0000-0000-0000-000000000000", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Something went wrong")).toBeVisible();
  await expect(page.getByText("Order not found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("notifications show real recent orders and can be closed", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  await page.getByRole("tab", { name: "bag" }).click();
  await page.getByRole("button", { name: /^Checkout · / }).click();
  await page.getByRole("button", { name: /^Place order · / }).click();
  await expect(page.getByText(/Order #\d+/)).toBeVisible();
  await page.getByRole("button", { name: "Back to home" }).click();

  await page.getByRole("button", { name: "bell" }).click();
  await expect(page.getByText("Order updates")).toBeVisible();
  await expect(page.getByText(/Order #\d+/)).toBeVisible();
  await page.getByRole("button", { name: "bell" }).click();
  await expect(page.getByText("Order updates")).toHaveCount(0);
});

test("checkout can change the café and the order uses it", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Add Caramel Latte" }).click();
  await page.getByRole("tab", { name: "bag" }).click();
  await page.getByRole("button", { name: /^Checkout · / }).click();

  await expect(page.getByText("Gulshan 2")).toBeVisible();
  await page.getByRole("button", { name: "Change café" }).click();
  await page.getByRole("radio", { name: /Dhanmondi/ }).click();
  await page.getByRole("button", { name: "Confirm café" }).click();

  // Returns to Checkout, not Home, with the new café selected.
  await expect(page.getByText("Pickup time")).toBeVisible();
  await expect(page.getByText("Dhanmondi")).toBeVisible();

  await page.getByRole("button", { name: /^Place order · / }).click();
  await expect(page.getByText("Dhanmondi", { exact: false })).toBeVisible();
});
