import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const APP = "http://127.0.0.1:8082";
const CONSOLE = process.env.CONSOLE_URL ?? "http://127.0.0.1:3200";
const OUT = "test-results/ui-audit";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() => chromium.launch());

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 1000 },
];

for (const viewport of VIEWPORTS) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  await page.addInitScript(() => localStorage.setItem("roastco.welcome", "1"));

  const shot = async (name) => {
    await page.screenshot({ path: `${OUT}/${viewport.name}-app-${name}.png` });
    console.log("shot", `${viewport.name}-app-${name}`);
  };

  await page.goto(`${APP}/sign-in`);
  await page.getByText("Welcome back", { exact: false }).waitFor();
  await shot("sign-in");

  await page.getByText("Explore demo account").click();
  await page.getByText("Pick your café").or(page.getByText("Popular")).first().waitFor();
  if (await page.getByText("Pick your café").isVisible()) {
    await shot("choose-cafe");
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
  }
  await page.getByText("Popular").waitFor();
  await shot("home");

  await page.getByText("Menu", { exact: true }).last().click();
  await page.getByPlaceholder("Search the menu…").waitFor();
  await shot("menu");

  await page.getByText("Home", { exact: true }).last().click();
  await page.getByText("Caramel Latte").first().click();
  await page.getByText("Size", { exact: true }).waitFor();
  await shot("item");

  await page.getByText("Add to bag", { exact: false }).click();
  await page.getByText(/Your bag/).last().waitFor();
  await shot("bag");

  await page.getByText(/Checkout ·/).last().click();
  await page.getByText("Payment", { exact: true }).waitFor();
  await shot("checkout");

  await context.close();
}

// Console: wide view of the kitchen + POS, and a narrow one for the mobile nav.
for (const viewport of VIEWPORTS) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto(`${CONSOLE}/login`);
  await page.locator("#email").fill("staff@roastco.app");
  await page.locator("#password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Dashboard" }).waitFor();
  await page.screenshot({ path: `${OUT}/${viewport.name}-console-dashboard.png` });

  await page.getByRole("link", { name: "Kitchen" }).first().click();
  await page.getByText("New tickets").waitFor();
  await page.screenshot({ path: `${OUT}/${viewport.name}-console-kitchen.png` });

  await page.getByRole("link", { name: "Counter POS" }).first().click();
  await page.getByRole("heading", { name: "Counter POS" }).waitFor();
  await page.screenshot({ path: `${OUT}/${viewport.name}-console-pos.png` });
  await context.close();
  console.log("console shots", viewport.name);
}

await browser.close();
console.log("done");
