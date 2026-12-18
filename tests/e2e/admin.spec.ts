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

    // Per-outlet availability ("86") toggles independently of the archive flag.
    const availability = row.getByRole("switch");
    await availability.click();
    await expect(availability).toHaveAttribute("aria-checked", "false");
    await availability.click();
    await expect(availability).toHaveAttribute("aria-checked", "true");

    expect(errors).toEqual([]);
  });

  test("admin creates and pauses an offer", async ({ page }) => {
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.admin.email);
    await page.getByRole("link", { name: "Offers" }).first().click();
    await expect(page.getByRole("heading", { name: "Offers" })).toBeVisible();

    const code = `QA${Date.now().toString().slice(-6)}`;
    await page.getByRole("button", { name: "New offer" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#promo-code").fill(code);
    await dialog.locator("#promo-percent").fill("20");
    await dialog.getByRole("button", { name: "Create offer" }).click();

    const row = page.getByRole("row").filter({ hasText: code });
    await expect(row).toBeVisible();
    await expect(row.getByText("20%")).toBeVisible();
    await row.getByRole("button", { name: "Pause" }).click();
    await expect(row.getByText("Paused")).toBeVisible();
  });

  test("admin manages the team: add a member and deactivate them", async ({ page }) => {
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.admin.email);
    await page.getByRole("link", { name: "Team" }).first().click();
    await expect(page.getByRole("heading", { name: "Team" })).toBeVisible();

    const email = `waiter${Date.now()}@roastco.app`;
    await page.getByRole("button", { name: "Add member" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#member-name").fill("QA Waiter");
    await dialog.locator("#member-email").fill(email);
    await dialog.locator("#member-password").fill("Password123!");
    await dialog.getByRole("button", { name: "Add member" }).click();

    const row = page.getByRole("row").filter({ hasText: email });
    await expect(row).toBeVisible();
    await row.getByRole("switch").click();
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  test("platform admin creates a business and an outlet", async ({ page }) => {
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.platform.email);
    await page.getByRole("link", { name: "Platform" }).first().click();
    await expect(page.getByRole("heading", { name: "Platform" })).toBeVisible();

    const name = `QA Cafe ${Date.now().toString().slice(-5)}`;
    await page.getByRole("button", { name: "New business" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#tenant-name").fill(name);
    await dialog.getByRole("button", { name: "Create business" }).click();

    const card = page.getByText(name).first().locator("xpath=ancestor::div[@data-slot='card']");
    await expect(card).toBeVisible();
    await expect(card.getByText("0 outlets")).toBeVisible();

    await card.getByRole("button", { name: "Add outlet" }).click();
    const branchDialog = page.getByRole("dialog");
    await branchDialog.locator("#branch-name").fill("Main Street");
    await branchDialog.getByRole("button", { name: "Add outlet" }).click();
    await expect(card.getByText("1 outlet")).toBeVisible();
  });

  test("admin sees every console page without runtime errors", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInConsole(page, ACCOUNTS.admin.email);

    for (const route of ["/dashboard", "/kitchen", "/orders", "/pos", "/menu", "/tables", "/team", "/offers", "/platform"]) {
      await page.goto(`${CONSOLE_URL}${route}`);
      await expect(page.locator("main")).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});
