import { expect, test } from "@playwright/test";
import { demoSignIn, isolateRateLimit } from "./helpers/app";

test.beforeEach(async ({ page }) => {
  await isolateRateLimit(page);
});

test("a table QR link carries the table into checkout and the order", async ({ page }) => {
  // The seeded QR token for Table 1 at Gulshan 2.
  await page.goto("/scan?t=g2-t1", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("You're at Table 1")).toBeVisible();
  await expect(page.getByText("Gulshan 2", { exact: false })).toBeVisible();

  await demoSignIn(page);
  await page.goto("/checkout", { waitUntil: "domcontentloaded" });

  await expect(page.getByText("Table 1 · Gulshan 2")).toBeVisible();
  await page.getByRole("button", { name: /^Place order · / }).click();

  await expect(page.getByText(/Order #\d+/)).toBeVisible();
  // Tracking summary keeps the table attached to the real order.
  await expect(page.getByText(/Table 1/)).toBeVisible();
});

test("an invalid table QR link shows a recoverable error", async ({ page }) => {
  await page.goto("/scan?t=not-a-real-table", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("This table link is no longer active")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
