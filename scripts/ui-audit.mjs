import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const APP = "http://127.0.0.1:8082";
const CONSOLE = process.env.CONSOLE_URL ?? "http://127.0.0.1:3100";
const OUT = "test-results/ui-audit";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() => chromium.launch());
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.setDefaultTimeout(20_000);
await page.addInitScript(() => localStorage.setItem("roastco.welcome", "1"));

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
};

await page.goto(`${APP}/sign-in`);
await page.getByText("Welcome back", { exact: false }).waitFor();
await shot("app-sign-in");

await page.goto(`${APP}/sign-up`);
await page.getByText("Create your", { exact: false }).waitFor();
await shot("app-sign-up");

await page.goto(`${APP}/sign-in`);
await page.getByText("Explore demo account").click();
await page.getByText("Pick your café").or(page.getByText("Popular")).first().waitFor();
if (await page.getByText("Pick your café").isVisible()) {
  await page.getByText("Gulshan 2").first().click();
  await page.getByText("Confirm café").click();
}
await page.getByText("Popular").waitFor();
await shot("app-home");

await page.getByText("Caramel Latte").first().click();
await page.getByText("Size", { exact: true }).waitFor();
await shot("app-item");

await page.getByText("Add to bag", { exact: false }).click();
await page.getByText(/Your bag/).last().waitFor();
await shot("app-bag");

await page.getByText(/Checkout ·/).last().click();
await page.getByText("Payment", { exact: true }).waitFor();
await shot("app-checkout");

await context.close();

const staffContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const staff = await staffContext.newPage();
staff.setDefaultTimeout(20_000);
await staff.goto(`${CONSOLE}/login`);
await staff.locator("#email").fill("staff@roastco.app");
await staff.locator("#password").fill("Password123!");
await staff.getByRole("button", { name: "Sign in" }).click();
await staff.getByRole("heading", { name: "Dashboard" }).waitFor();
await staff.screenshot({ path: `${OUT}/console-dashboard.png` });
await staff.getByRole("link", { name: "Kitchen" }).first().click();
await staff.getByText("New tickets").waitFor();
await staff.screenshot({ path: `${OUT}/console-kitchen.png` });
await staff.getByRole("link", { name: "Counter POS" }).first().click();
await staff.getByRole("heading", { name: "Counter POS" }).waitFor();
await staff.screenshot({ path: `${OUT}/console-pos.png` });
await staffContext.close();

await browser.close();
console.log("done");
