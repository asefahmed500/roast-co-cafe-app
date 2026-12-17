import { expect, test } from "@playwright/test";
import { demoSignIn, isolateRateLimit } from "./helpers/app";

const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "laptop", width: 1366, height: 768 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

const horizontalOverflow = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const viewport of viewports) {
  test(`layout fits without horizontal overflow at ${viewport.name} (${viewport.width}×${viewport.height})`, async ({ page }) => {
    await isolateRateLimit(page);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await demoSignIn(page);

    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("tab", { name: "home" })).toBeVisible();

    await page.getByRole("tab", { name: "menu" }).click();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);

    await page.getByRole("tab", { name: "bag" }).click();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);

    await page.getByRole("tab", { name: "profile" }).click();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });
}
