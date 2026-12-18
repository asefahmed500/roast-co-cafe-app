import { expect, test } from "@playwright/test";
import { APP_URL, isolateRateLimit, signInCustomerDemo, watchForErrors } from "../helpers/app";

test.describe("customer app", () => {
  test("complete order journey: browse → options → bag → checkout → tracking → history", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInCustomerDemo(page);

    // Menu search narrows the list (rows are identified by their description,
    // which only the menu list shows).
    await page.getByText("Menu", { exact: true }).last().click();
    await page.getByPlaceholder("Search the menu…").fill("croissant");
    await expect(page.getByText("Baked fresh every morning.")).toBeVisible();
    await page.getByPlaceholder("Search the menu…").fill("nothing-like-this");
    await expect(page.getByText("Nothing matches that search.")).toBeVisible();
    await page.getByPlaceholder("Search the menu…").fill("latte");

    // Item detail with a size option changes the price.
    await page.getByText("Home", { exact: true }).last().click();
    await page.getByText("Caramel Latte").first().click();
    await expect(page.getByText("Size", { exact: true })).toBeVisible();
    await page.getByText("L", { exact: true }).click();
    await page.getByText("Oat", { exact: true }).click();
    await page.getByText("Add to bag", { exact: false }).click();

    // Bag: quantity, promo removal + invalid promo + re-apply.
    await expect(page.getByText(/Your bag/).last()).toBeVisible();
    await page.getByLabel("Increase quantity").filter({ visible: true }).first().click();
    await page.getByText("Remove").click();
    await page.getByPlaceholder("Promo code (try COFFEE10)").fill("NOPE10");
    await page.getByText("Apply", { exact: true }).click();
    await expect(page.getByText("That promo code is not valid")).toBeVisible();
    await page.getByPlaceholder("Promo code (try COFFEE10)").fill("COFFEE10");
    await page.getByText("Apply", { exact: true }).click();
    await expect(page.getByText("Applied")).toBeVisible();

    // Checkout: dine-in, cash, place the order.
    await page.getByText(/Checkout ·/).last().click();
    await expect(page.getByText("Payment", { exact: true })).toBeVisible();
    await page.getByText("Dine-in", { exact: true }).first().click();
    await page.getByText("Cash at counter").click();
    await page.getByText("Place order", { exact: false }).click();

    // Tracking screen.
    await expect(page.getByText(/Order #\d+/).first()).toBeVisible();
    await expect(page.getByText("Order received").first()).toBeVisible();
    const tracking = await page.locator("body").innerText();
    const orderNumber = tracking.match(/Order #(\d+)/)?.[1];
    expect(orderNumber).toBeTruthy();

    // History contains the same order.
    await page.getByText("Back to home").click();
    await page.getByText("Profile", { exact: true }).last().click();
    await page.getByText("Order history").click();
    await expect(page.getByText(`#${orderNumber}`).first()).toBeVisible();

    // The invalid-promo step above is an expected 404; everything else must be clean.
    expect(errors.filter((entry) => !entry.includes("/api/promos/NOPE10"))).toEqual([]);
  });

  test("favourites are saved and listed", async ({ page }) => {
    await isolateRateLimit(page);
    await signInCustomerDemo(page);
    await page.getByText("Caramel Latte").first().click();
    await page.getByLabel("Add to favourites").click();
    await expect(page.getByLabel("Remove from favourites")).toBeVisible();
    await page.getByLabel("Go back").click();

    await page.getByText("Profile", { exact: true }).last().click();
    await page.getByText("Favourites").click();
    await expect(page.getByText("Nothing saved yet")).toHaveCount(0);
    await expect(page.getByText("Caramel Latte").filter({ visible: true }).first()).toBeVisible();
  });

  test("table QR attaches the table and auto-continues", async ({ page }) => {
    await isolateRateLimit(page);
    await page.goto(`${APP_URL}/scan?t=gulshan-2-table-2`);
    await expect(page.getByText("SCAN SUCCESSFUL")).toBeVisible();
    await expect(page.getByText("You're at Table 2")).toBeVisible();
    // Guest → auto-forwarded to sign-in; the table stays attached.
    await page.waitForURL(/sign-in/);
    const stored = await page.evaluate(() => localStorage.getItem("roastco.table"));
    expect(stored).toContain("Table 2");
  });

  test("a fresh order can be cancelled from tracking", async ({ page }) => {
    await isolateRateLimit(page);
    await signInCustomerDemo(page);
    await page.getByText("Caramel Latte").first().click();
    await page.getByText("Add to bag", { exact: false }).click();
    await page.getByText(/Checkout ·/).last().click();
    await page.getByText("Place order", { exact: false }).click();
    await expect(page.getByText(/Order #\d+/).first()).toBeVisible();

    await page.getByText("Cancel order", { exact: true }).click();
    await page.getByText("Yes, cancel").click();
    await expect(page.getByText("Cancelled").first()).toBeVisible();
    await expect(page.getByText("Cancel order", { exact: true })).toHaveCount(0);
  });

  test("checkout redeems points and sends a kitchen note", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInCustomerDemo(page);
    await page.getByText("Caramel Latte").first().click();
    await page.getByText("Add to bag", { exact: false }).click();
    await page.getByText(/Checkout ·/).last().click();
    await expect(page.getByText("Payment", { exact: true })).toBeVisible();

    await page.getByPlaceholder("Allergies, no sugar, extra napkins…").fill("QA kitchen note");
    await page.getByText(/Use \d+ points/).first().click();
    await expect(page.getByText("Points discount")).toBeVisible();

    await page.getByText("Place order", { exact: false }).click();
    await expect(page.getByText(/Order #\d+/).first()).toBeVisible();
    await expect(page.getByText("QA kitchen note", { exact: false })).toBeVisible();
    await expect(page.getByText(/points · −/).first()).toBeVisible();
    expect(errors.filter((entry) => !entry.includes("/api/promos/NOPE10"))).toEqual([]);
  });

  test("a guest bag survives sign-in and returns to checkout", async ({ page }) => {
    await isolateRateLimit(page);
    await page.goto(`${APP_URL}/menu`);
    await page.getByPlaceholder("Search the menu…").fill("matcha");
    await page.getByText("Matcha Latte").first().click();
    await page.getByText("Add to bag", { exact: false }).click();
    await expect(page.getByText(/Your bag/).last()).toBeVisible();

    await page.getByText(/Checkout ·/).last().click();
    await page.getByText("Place order", { exact: false }).click();

    // Signed out → sign in, then straight back to checkout.
    await expect(page.getByText("Welcome back", { exact: false })).toBeVisible();
    await page.getByText("Explore demo account").click();
    await expect(page.getByText("Payment", { exact: true })).toBeVisible();

    // No café yet → the picker opens and returns to checkout afterwards.
    await page.getByText("Place order", { exact: false }).click();
    await expect(page.getByText("Pick your café")).toBeVisible();
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
    await expect(page.getByText("Payment", { exact: true })).toBeVisible();

    // The guest's item was merged into the account's bag, not dropped.
    await page.getByLabel("Go back").last().click();
    await expect(page.getByText("Matcha Latte").filter({ visible: true }).first()).toBeVisible();
  });

  test("an invalid QR token shows a recoverable error", async ({ page }) => {
    await isolateRateLimit(page);
    await page.goto(`${APP_URL}/scan?t=not-a-real-table`);
    await expect(page.getByText("This table link is no longer active")).toBeVisible();
    await expect(page.getByText("Try again")).toBeVisible();
  });
});
