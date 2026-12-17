import { expect, test } from "@playwright/test";
import { isolate, signIn, STAFF } from "./helpers";

test("staff takes a counter order and moves it through the board", async ({ page }) => {
  await isolate(page);
  await signIn(page, STAFF);
  await page.getByRole("link", { name: "Counter POS" }).click();
  await expect(page.getByRole("heading", { name: "Counter POS" })).toBeVisible();

  await page.getByRole("button", { name: "Add Caramel Latte" }).first().click();
  await page.getByRole("button", { name: "Add Butter Croissant" }).first().click();
  const place = page.getByRole("button", { name: /Place order · ৳410/ });
  await expect(place).toBeEnabled();
  await place.click();

  const confirmation = page.getByText(/Order #\d+ placed/).first();
  await expect(confirmation).toBeVisible();
  const number = ((await confirmation.textContent()) ?? "").match(/#(\d+)/)?.[1];
  expect(number).toBeTruthy();

  // The order shows up on the live board and advances through real statuses.
  await page.getByRole("link", { name: "Orders" }).click();
  const card = page.getByTestId(`order-${number}`);
  await expect(card).toBeVisible();
  await expect(card.getByText("Received")).toBeVisible();

  await card.getByRole("button", { name: "Start brewing" }).click();
  await expect(card.getByText("Brewing")).toBeVisible();

  await card.getByRole("button", { name: "Mark ready" }).click();
  await expect(card.getByText("Ready")).toBeVisible();

  await card.getByRole("button", { name: "Mark picked up" }).click();
  await expect(card.getByText("Picked up")).toBeVisible();
  await expect(card.getByRole("button", { name: "Mark picked up" })).toHaveCount(0);
});

test("cancelling an order goes through a confirmation dialog", async ({ page }) => {
  await isolate(page);
  await signIn(page, STAFF);
  await page.getByRole("link", { name: "Counter POS" }).click();
  await page.getByRole("button", { name: "Add Espresso" }).first().click();
  await page.getByRole("button", { name: /Place order ·/ }).click();
  const confirmation = page.getByText(/Order #\d+ placed/).first();
  await expect(confirmation).toBeVisible();
  const number = ((await confirmation.textContent()) ?? "").match(/#(\d+)/)?.[1];

  await page.getByRole("link", { name: "Orders" }).click();
  const card = page.getByTestId(`order-${number}`);
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: `Cancel order #${number}?` })).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(card.getByText("Cancelled")).toBeVisible();
});
