import { expect, test } from "@playwright/test";
import { isolate, signIn, STAFF, unique } from "./helpers";

test("staff adds a table, previews its QR menu, deactivates and deletes it", async ({ page }) => {
  await isolate(page);
  await signIn(page, STAFF);
  await page.getByRole("link", { name: "Tables & QR", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tables & QR" })).toBeVisible();

  const label = unique("QA Table");
  await page.getByRole("button", { name: "Add table" }).click();
  await page.getByLabel("Table name").fill(label);
  await page.getByLabel("Seats").fill("4");
  await page.getByRole("button", { name: "Create table" }).click();

  const card = page.getByTestId(`table-${label}`);
  await expect(card).toBeVisible();
  await expect(card.getByText("4 seats")).toBeVisible();

  // The QR endpoint is authenticated and returns a real SVG rendered as an image.
  await card.getByRole("button", { name: "QR menu" }).click();
  await expect(page.getByRole("img", { name: `QR code for ${label}` })).toBeVisible();
  await expect(page.getByText(/\/scan\?t=/)).toBeVisible();
  await page.keyboard.press("Escape");

  // Active switch persists to the API.
  const toggle = card.getByRole("switch", { name: `${label} active` });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(card.getByRole("switch", { name: `${label} active` })).toHaveAttribute("aria-checked", "false");

  await card.getByRole("button", { name: `Delete ${label}` }).click();
  await page.getByRole("button", { name: "Delete table" }).click();
  await expect(page.getByTestId(`table-${label}`)).toHaveCount(0);
});
