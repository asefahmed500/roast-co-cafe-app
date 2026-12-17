import { expect, test } from "@playwright/test";
import { ACCOUNTS, API_URL, isolateRateLimit, signInCustomerDemo } from "../helpers/app";

/**
 * Cross-surface sync: what the kitchen does in the console (here through the
 * same API the console calls) must reach the customer's tracking screen.
 */
test("customer tracking follows kitchen status and payment", async ({ page, request }) => {
  await isolateRateLimit(page);
  await signInCustomerDemo(page);

  await page.getByText("Caramel Latte").first().click();
  await page.getByText("Add to bag", { exact: false }).click();
  await page.getByText(/Checkout ·/).last().click();
  await page.getByText("Cash at counter").click();
  await page.getByText("Place order", { exact: false }).click();
  await expect(page.getByText(/Order #\d+/).first()).toBeVisible();

  const orderId = new URL(page.url()).pathname.split("/").pop();
  expect(orderId).toBeTruthy();

  const login = await request.post(`${API_URL}/api/auth/login`, { data: ACCOUNTS.staff });
  expect(login.status()).toBe(200);
  const { token } = (await login.json()) as { token: string };
  const headers = { Authorization: `Bearer ${token}` };

  for (const status of ["brewing", "ready"]) {
    const updated = await request.patch(`${API_URL}/api/staff/orders/${orderId}/status`, {
      headers,
      data: { status },
    });
    expect(updated.status(), `advance to ${status}`).toBe(200);
  }
  const paid = await request.patch(`${API_URL}/api/staff/orders/${orderId}/payment`, {
    headers,
    data: { paid: true },
  });
  expect(paid.status()).toBe(200);

  // The tracking screen reads the same order back from the API.
  await page.reload();
  await expect(page.getByText("Ready for pickup").first()).toBeVisible();
  await expect(page.getByText(/Paid ·/)).toBeVisible();
});
