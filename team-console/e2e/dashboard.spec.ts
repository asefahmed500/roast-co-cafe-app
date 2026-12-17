import { expect, test } from "@playwright/test";
import { ADMIN, isolate, signIn } from "./helpers";

test("dashboard shows live numbers and follows the selected café", async ({ page }) => {
  await isolate(page);
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);

  for (const label of ["Orders today", "Revenue today", "Open orders", "Tables"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Gulshan 2 · today at a glance")).toBeVisible();

  await page.getByLabel("Café").click();
  await page.getByRole("option", { name: "Banani" }).click();
  await expect(page.getByText("Banani · today at a glance")).toBeVisible();
});
