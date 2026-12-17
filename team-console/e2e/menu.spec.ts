import { expect, test } from "@playwright/test";
import { ADMIN, isolate, signIn, unique } from "./helpers";

test("admin creates, edits, archives and restores a menu item", async ({ page }) => {
  await isolate(page);
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();

  const name = unique("QA Latte");
  await page.getByRole("button", { name: "New item" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Description").fill("QA test drink");
  await page.getByLabel("Price (৳)").fill("275");
  await page.getByRole("button", { name: "Add item" }).click();

  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toBeVisible();
  await expect(row.getByText("Live")).toBeVisible();

  // Read back after a refresh (database persistence, not just local state).
  await page.reload();
  await expect(page.getByRole("row").filter({ hasText: name })).toBeVisible();

  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await page.getByLabel("Price (৳)").fill("300");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("row").filter({ hasText: name }).getByText("৳300")).toBeVisible();

  await page.getByRole("button", { name: `Archive ${name}` }).click();
  await expect(page.getByRole("row").filter({ hasText: name }).getByText("Archived")).toBeVisible();

  await page.getByRole("button", { name: `Restore ${name}` }).click();
  await expect(page.getByRole("row").filter({ hasText: name }).getByText("Live")).toBeVisible();

  // Search narrows the table to the item.
  await page.getByLabel("Search the menu").fill(name);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
});
