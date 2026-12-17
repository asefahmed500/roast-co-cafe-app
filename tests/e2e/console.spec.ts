import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  apiClient,
  auth,
  isolateRateLimit,
  registerCustomer,
  signInConsole,
  watchForErrors,
} from "../helpers/app";

/** Create a real order through the API so UI flows have fresh data to work on. */
async function createOrder(request: import("@playwright/test").APIRequestContext): Promise<number> {
  const client = apiClient(request);
  const token = await registerCustomer(client);
  const placed = await client.post(
    "/api/orders",
    {
      cafeId: "gulshan-2",
      mode: "pickup",
      payment: "cash",
      timeSlot: "ASAP",
      items: [{ id: "espresso", qty: 1, note: "QA ticket" }],
    },
    { headers: auth(token) },
  );
  expect(placed.status()).toBe(201);
  return ((await placed.json()) as { orderNumber: number }).orderNumber;
}

test.describe("team console", () => {
  test("dashboard, kitchen board and full ticket lifecycle", async ({ page, request }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    const orderNumber = await createOrder(request);

    await signInConsole(page, ACCOUNTS.staff.email);
    await expect(page.getByText("Revenue today")).toBeVisible();

    await page.getByRole("link", { name: "Kitchen" }).first().click();
    await expect(page.getByText("New tickets")).toBeVisible();

    // The new-order chime can be toggled (audio itself needs a user gesture).
    const sound = page.getByRole("button", { name: /Sound (on|off)/ });
    const before = await sound.getAttribute("aria-pressed");
    await sound.click();
    await expect(sound).not.toHaveAttribute("aria-pressed", before ?? "false");

    const ticket = page
      .getByText(`#${orderNumber}`)
      .first()
      .locator("xpath=ancestor::div[@data-slot='card']");
    await expect(ticket).toBeVisible();

    await ticket.getByRole("button", { name: "Start brewing" }).click();
    await expect(ticket.getByRole("button", { name: "Mark ready" })).toBeVisible();
    await ticket.getByRole("button", { name: "Mark ready" }).click();
    await expect(ticket.getByRole("button", { name: "Mark served" })).toBeVisible();
    await ticket.getByRole("button", { name: "Mark served" }).click();
    await expect(page.getByText(`#${orderNumber}`)).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("orders board filters and cancels an order", async ({ page, request }) => {
    await isolateRateLimit(page);
    const orderNumber = await createOrder(request);
    await signInConsole(page, ACCOUNTS.staff.email);

    await page.getByRole("link", { name: "Orders" }).first().click();
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    await page.getByRole("tab", { name: "Received" }).click();

    const card = page.getByTestId(`order-${orderNumber}`);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click();
    // The cancelled order leaves the Received filter, then shows under Cancelled.
    await expect(card).toHaveCount(0);
    await page.getByRole("tab", { name: "Cancelled" }).click();
    await expect(page.getByTestId(`order-${orderNumber}`).getByText("Cancelled")).toBeVisible();
  });

  test("counter POS: customize a drink, pick a table and send it to the kitchen", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await signInConsole(page, ACCOUNTS.staff.email);

    await page.getByRole("link", { name: "Counter POS" }).first().click();
    await expect(page.getByRole("heading", { name: "Counter POS" })).toBeVisible();

    await page.getByRole("button", { name: "Add Espresso" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.locator("#line-size").click();
    await page.getByRole("option", { name: "L", exact: true }).click();
    await dialog.locator("#line-milk").click();
    await page.getByRole("option", { name: "Oat", exact: true }).click();
    await dialog.locator("#line-note").fill("QA extra hot");
    await dialog.getByRole("button", { name: "Increase quantity" }).click();
    await dialog.getByRole("button", { name: /Add to ticket/ }).click();

    await expect(page.getByText("QA extra hot")).toBeVisible();
    await page.locator("#table").click();
    await page.getByRole("option", { name: /Table 1/ }).click();
    await page.getByRole("button", { name: /Send to kitchen/ }).click();
    await expect(page.getByText("sent to the kitchen", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the kitchen board" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("tables: create, QR dialog, deactivate and delete", async ({ page }) => {
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.staff.email);
    await page.getByRole("link", { name: "Tables & QR" }).first().click();
    await expect(page.getByRole("heading", { name: "Tables & QR" })).toBeVisible();

    const label = `QA Table ${Date.now().toString().slice(-5)}`;
    await page.getByRole("button", { name: "Add table" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#table-label").fill(label);
    await dialog.locator("#table-seats").fill("4");
    await dialog.getByRole("button", { name: "Create table" }).click();

    const card = page.getByTestId(`table-${label}`);
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: "QR menu" }).click();
    await expect(page.getByRole("img", { name: `QR code for ${label}` })).toBeVisible();
    await expect(page.getByText("/scan?t=")).toBeVisible();
    await page.keyboard.press("Escape");

    await card.getByRole("switch").click();
    await expect(card.getByRole("switch")).toHaveAttribute("aria-checked", "false");

    await card.getByRole("button", { name: `Delete ${label}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete table" }).click();
    await expect(card).toHaveCount(0);
  });

  test("records payment for an order", async ({ page, request }) => {
    await isolateRateLimit(page);
    const orderNumber = await createOrder(request);
    await signInConsole(page, ACCOUNTS.staff.email);

    await page.getByRole("link", { name: "Orders" }).first().click();
    const card = page.getByTestId(`order-${orderNumber}`);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Mark paid" }).click();
    await expect(card.getByText("Paid", { exact: true })).toBeVisible();
    await card.getByRole("button", { name: "Mark unpaid" }).click();
    await expect(card.getByText("Pay at counter", { exact: true })).toBeVisible();
  });

  test("staff cannot reach the admin menu page", async ({ page }) => {
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.staff.email);
    // The mobile nav is in the DOM but hidden at this viewport: only count visible links.
    await expect(page.getByRole("link", { name: "Menu", exact: true }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Team", exact: true }).filter({ visible: true })).toHaveCount(0);
    await page.goto(`${page.url().split("/dashboard")[0]}/menu`);
    await expect(page.getByText("Menu management is for administrators")).toBeVisible();
  });
});
