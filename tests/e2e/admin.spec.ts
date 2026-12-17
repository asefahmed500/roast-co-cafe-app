import { expect, test } from "@playwright/test";
import { ACCOUNTS, CONSOLE_URL, isolateRateLimit, signInConsole, watchForErrors } from "../helpers/app";

test.describe("admin console", () => {
  test("menu management: create → edit → archive → restore", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInConsole(page, ACCOUNTS.admin.email);

    await page.getByRole("link", { name: "Menu" }).first().click();
    await expect(page.getByRole("heading", { name: "Menu" })).toBeVisible();

    const name = `QA Latte ${Date.now().toString().slice(-6)}`;
    await page.getByRole("button", { name: "New item" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#item-name").fill(name);
    await dialog.locator("#item-description").fill("Created by the E2E suite");
    await dialog.locator("#item-price").fill("275");
    await dialog.locator("#item-minutes").fill("4");
    await dialog.getByRole("button", { name: "Add item" }).click();

    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toBeVisible();
    await expect(row.getByText("Live")).toBeVisible();

    await row.getByRole("button", { name: `Edit ${name}` }).click();
    await dialog.locator("#item-price").fill("300");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(row.getByText("৳300")).toBeVisible();

    await row.getByRole("button", { name: `Archive ${name}` }).click();
    await expect(row.getByText("Archived")).toBeVisible();

    await row.getByRole("button", { name: `Restore ${name}` }).click();
    await expect(row.getByText("Live")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("admin sees every console page without runtime errors", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInConsole(page, ACCOUNTS.admin.email);

    for (const route of ["/dashboard", "/kitchen", "/orders", "/pos", "/menu", "/tables"]) {
      await page.goto(`${CONSOLE_URL}${route}`);
      await expect(page.locator("main")).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});
