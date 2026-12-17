import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  expectNoHorizontalOverflow,
  isolateRateLimit,
  signInConsole,
  signInCustomerDemo,
} from "../helpers/app";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "laptop", width: 1366, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

for (const viewport of VIEWPORTS) {
  test(`customer app fits ${viewport.name} (${viewport.width}×${viewport.height})`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await isolateRateLimit(page);
    await signInCustomerDemo(page);
    await expectNoHorizontalOverflow(page);

    await page.getByText("Menu", { exact: true }).last().click();
    await expect(page.getByPlaceholder("Search the menu…")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByText("Bag", { exact: true }).last().click();
    await expectNoHorizontalOverflow(page);

    await page.getByText("Profile", { exact: true }).last().click();
    await expectNoHorizontalOverflow(page);
  });
}

for (const viewport of VIEWPORTS.slice(2)) {
  test(`console fits ${viewport.name} (${viewport.width}×${viewport.height})`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await isolateRateLimit(page);
    await signInConsole(page, ACCOUNTS.staff.email);
    await expectNoHorizontalOverflow(page);

    await page.getByRole("link", { name: "Kitchen" }).first().click();
    await expect(page.getByText("New tickets")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole("link", { name: "Counter POS" }).first().click();
    await expect(page.getByRole("heading", { name: "Counter POS" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}
