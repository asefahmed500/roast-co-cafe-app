/**
 * Browser check for the two user-facing surfaces:
 *   - customer app (Expo web, :8082)
 *   - team console  (Next.js, :3001): kitchen, orders, POS, tables, admin menu
 *
 * Screenshots land in test-results/browser-check/.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const APP = "http://127.0.0.1:8082";
const CONSOLE = process.env.CONSOLE_URL ?? "http://127.0.0.1:3001";
const SHOTS = "test-results/browser-check";
mkdirSync(SHOTS, { recursive: true });

let passed = 0;
let failed = 0;

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL  ${name}`);
    console.log(`      ${String(error.message ?? error).split("\n")[0]}`);
  }
}

async function shot(page, name) {
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const browser = await chromium
  .launch({ channel: "chrome", headless: true })
  .catch(() => chromium.launch({ headless: true }));

let orderNumber = null;

try {
  /* ------------------------------ customer app ----------------------------- */
  const customerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await customerContext.newPage();
  page.setDefaultTimeout(20_000);

  await check("customer · splash and welcome", async () => {
    await page.goto(APP);
    await page.getByText("Coffee, your way").waitFor();
    await shot(page, "customer-01-welcome");
  });

  await check("customer · onboarding → sign in", async () => {
    await page.getByText("Next", { exact: true }).click();
    await page.getByText("Get started").click();
    await page.getByText("Welcome back", { exact: false }).waitFor();
    await shot(page, "customer-02-signin");
  });

  await check("customer · demo sign-in → choose café", async () => {
    await page.getByText("Explore demo account").click();
    await page.getByText("Pick your café").waitFor();
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
  });

  await check("customer · home", async () => {
    await page.getByText("Popular").waitFor();
    await shot(page, "customer-03-home");
  });

  await check("customer · menu search", async () => {
    await page.getByText("Menu", { exact: true }).last().click();
    await page.getByPlaceholder("Search the menu…").fill("latte");
    await page.getByText("Caramel Latte").first().waitFor();
    await shot(page, "customer-04-menu-search");
  });

  const visible = (locator) => locator.filter({ visible: true }).first();

  await check("customer · item detail → bag", async () => {
    // The Menu tab stays mounted (inert) behind Home; click from the focused screen.
    await page.getByText("Home", { exact: true }).click();
    await page.getByText("Caramel Latte").first().click();
    await visible(page.getByText("Size", { exact: true })).waitFor();
    await shot(page, "customer-05-item");
    await visible(page.getByText("L", { exact: true })).click();
    await visible(page.getByText("Add to bag", { exact: false })).click();
    await visible(page.getByText(/Your bag/)).waitFor();
    await shot(page, "customer-06-bag");
  });

  await check("customer · checkout → place order", async () => {
    await visible(page.getByText(/Checkout ·/)).click();
    await visible(page.getByText("Payment")).waitFor();
    await visible(page.getByText("Dine-in", { exact: true })).click();
    await visible(page.getByText("Cash at counter")).click();
    await shot(page, "customer-07-checkout");
    await visible(page.getByText("Place order", { exact: false })).click();
    await visible(page.getByText(/Order #\d+/)).waitFor();
    const text = await page.locator("body").innerText();
    orderNumber = text.match(/Order #(\d+)/)?.[1] ?? null;
    await shot(page, "customer-08-tracking");
  });

  await check("customer · order history and profile", async () => {
    await visible(page.getByText("Back to home")).click();
    await visible(page.getByText("Profile", { exact: true })).click();
    await visible(page.getByText("POINTS")).waitFor();
    await shot(page, "customer-10-profile");
    await visible(page.getByText("Order history")).click();
    if (orderNumber) await page.getByText(`#${orderNumber}`).first().waitFor();
    await shot(page, "customer-09-history");
  });

  await customerContext.close();

  /* ------------------------------ staff console ---------------------------- */
  const staffContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const staff = await staffContext.newPage();
  staff.setDefaultTimeout(20_000);

  await check("console · staff sign-in → dashboard", async () => {
    await staff.goto(`${CONSOLE}/login`);
    await staff.locator("#email").fill("staff@roastco.app");
    await staff.locator("#password").fill("Password123!");
    await staff.getByRole("button", { name: "Sign in" }).click();
    await staff.getByRole("heading", { name: "Dashboard" }).waitFor();
    await staff.getByText("Orders today").waitFor();
    await shot(staff, "console-01-dashboard");
  });

  await check("console · kitchen sees the app order and advances it", async () => {
    await staff.getByRole("link", { name: "Kitchen" }).first().click();
    await staff.getByText("New tickets").waitFor();
    if (orderNumber) await staff.getByText(`#${orderNumber}`).first().waitFor();
    await shot(staff, "console-02-kitchen");
    await staff.getByRole("button", { name: "Start brewing" }).first().click();
    await staff.getByRole("button", { name: "Mark ready" }).first().waitFor();
    await shot(staff, "console-03-kitchen-preparing");
  });

  await check("console · orders board", async () => {
    await staff.getByRole("link", { name: "Orders" }).first().click();
    await staff.getByRole("heading", { name: "Orders" }).waitFor();
    await staff.getByText("All", { exact: true }).waitFor();
    await shot(staff, "console-04-orders");
  });

  await check("console · counter POS sends an order to the kitchen", async () => {
    await staff.getByRole("link", { name: "Counter POS" }).first().click();
    await staff.getByRole("heading", { name: "Counter POS" }).waitFor();
    await staff.getByRole("button", { name: "Add Espresso" }).click();
    await staff.getByRole("dialog").getByRole("button", { name: /Add to ticket/ }).click();
    await staff.locator("#table").click();
    await staff.getByRole("option", { name: /Table 1/ }).click();
    await shot(staff, "console-05-pos");
    await staff.getByRole("button", { name: /Send to kitchen/ }).click();
    await staff.getByText("sent to the kitchen", { exact: false }).first().waitFor();
  });

  await check("console · tables & QR dialog", async () => {
    await staff.getByRole("link", { name: "Tables & QR" }).first().click();
    await staff.getByRole("heading", { name: "Tables & QR" }).waitFor();
    await staff.getByRole("button", { name: "QR menu" }).first().click();
    await staff.getByRole("img", { name: /QR code for/ }).waitFor();
    await shot(staff, "console-06-tables-qr");
    await staff.keyboard.press("Escape");
  });

  await staffContext.close();

  /* ------------------------------ admin console ---------------------------- */
  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const admin = await adminContext.newPage();
  admin.setDefaultTimeout(20_000);

  const itemName = `QA Latte ${Date.now().toString().slice(-6)}`;

  await check("admin · sign-in → dashboard", async () => {
    await admin.goto(`${CONSOLE}/login`);
    await admin.locator("#email").fill("admin@roastco.app");
    await admin.locator("#password").fill("Password123!");
    await admin.getByRole("button", { name: "Sign in" }).click();
    await admin.getByRole("heading", { name: "Dashboard" }).waitFor();
  });

  await check("admin · menu management: create → archive", async () => {
    await admin.getByRole("link", { name: "Menu" }).first().click();
    await admin.getByRole("heading", { name: "Menu" }).waitFor();
    await admin.getByRole("button", { name: "New item" }).click();
    await admin.locator("#item-name").fill(itemName);
    await admin.locator("#item-description").fill("Created by the browser check");
    await admin.locator("#item-price").fill("275");
    await admin.getByRole("button", { name: "Add item" }).click();
    await admin.getByText(itemName).first().waitFor();
    await shot(admin, "admin-01-menu-created");
    await admin.getByRole("button", { name: `Archive ${itemName}` }).click();
    await admin.getByText("Archived").first().waitFor();
    await shot(admin, "admin-02-menu-archived");
  });

  await adminContext.close();
} finally {
  await browser.close();
}

console.log(`\n${passed} passed · ${failed} failed`);
if (failed > 0) process.exitCode = 1;
