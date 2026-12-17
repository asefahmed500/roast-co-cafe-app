/**
 * End-to-end smoke test across all three surfaces:
 *   customer app (Expo web) → Worker API → team console (Next.js).
 *
 * Prerequisites (started separately):
 *   wrangler dev        http://127.0.0.1:8787   (local D1, migrated)
 *   serve dist          http://127.0.0.1:8082   (Expo web export, --single)
 *   next start          http://127.0.0.1:3000   (team console build)
 */
import { chromium } from "@playwright/test";

const APP = "http://127.0.0.1:8082";
const CONSOLE = process.env.CONSOLE_URL ?? "http://127.0.0.1:3000";

let step = 0;
function log(message) {
  step += 1;
  console.log(`${String(step).padStart(2, "0")} ✓ ${message}`);
}

function fail(message) {
  throw new Error(message);
}

async function main() {
  const browser = await chromium
    .launch({ channel: "chrome", headless: true })
    .catch(() => chromium.launch({ headless: true }));

  try {
    /* ------------------------------ customer ------------------------------ */
    const customer = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await customer.newPage();
    page.setDefaultTimeout(20_000);

    await page.goto(APP);
    await page.getByText("Roast & Co.").first().waitFor();
    log("Splash renders the brand");

    await page.getByText("Get started").click({ timeout: 10_000 }).catch(async () => {
      // First visit lands on welcome 1; skip to welcome 2.
      await page.getByText("Skip").click();
      await page.getByText("Get started").click();
    });
    await page.getByText("Welcome", { exact: false }).first().waitFor();
    log("Onboarding reaches the sign-in screen");

    await page.getByText("Explore demo account").click();
    log("Demo account signed in");

    await page.getByText("Pick your café").waitFor();
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
    log("Café selected");

    await page.getByText("Popular").waitFor();
    log("Home shows the popular menu");

    await page.getByText("Menu", { exact: true }).last().click();
    await page.getByPlaceholder("Search the menu…").waitFor();
    log("Menu tab opens with search");

    await page.getByText("Home", { exact: true }).last().click();
    await page.getByText("Caramel Latte").first().click();
    await page.getByText("Add to bag", { exact: false }).click();
    log("Item added to the bag");

    await page.getByText("Checkout", { exact: false }).last().click();
    await page.getByText("Place order", { exact: false }).click();
    await page.getByText("Order #", { exact: false }).first().waitFor();
    const trackingText = await page.locator("body").innerText();
    const orderNumber = trackingText.match(/Order #(\d+)/)?.[1];
    if (!orderNumber) fail("Tracking screen did not show an order number");
    log(`Order #${orderNumber} placed and tracking opened`);
    await customer.close();

    /* ------------------------------- console ------------------------------ */
    const staff = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const consolePage = await staff.newPage();
    consolePage.setDefaultTimeout(20_000);

    await consolePage.goto(`${CONSOLE}/login`);
    await consolePage.locator("#email").fill("staff@roastco.app");
    await consolePage.locator("#password").fill("Password123!");
    await consolePage.getByRole("button", { name: "Sign in" }).click();
    await consolePage.getByText("Dashboard").first().waitFor();
    log("Staff signed in to the console");

    await consolePage.getByRole("link", { name: "Kitchen" }).first().click();
    await consolePage.getByText("New tickets").waitFor();
    await consolePage.getByText(`#${orderNumber}`).first().waitFor();
    log(`Kitchen board shows the customer's order #${orderNumber}`);

    await consolePage.getByRole("button", { name: "Start brewing" }).first().click();
    await consolePage.getByRole("button", { name: "Mark ready" }).first().waitFor();
    log("Kitchen advanced the order to preparing");

    await consolePage.getByRole("button", { name: "Mark ready" }).first().click();
    await consolePage.getByRole("button", { name: "Mark served" }).first().waitFor();
    log("Kitchen marked the order ready");

    // QR menu link from the tables page.
    await consolePage.getByRole("link", { name: "Tables & QR" }).first().click();
    await consolePage.getByRole("button", { name: "QR menu" }).first().click();
    const menuLink = await consolePage.locator("p.break-all").innerText();
    await consolePage.getByRole("button", { name: "Close" }).click().catch(() => consolePage.keyboard.press("Escape"));

    const scanned = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const scanPage = await scanned.newPage();
    await scanPage.goto(menuLink.trim());
    await scanPage.getByText("SCAN SUCCESSFUL").waitFor();
    await scanPage.getByText("You're at", { exact: false }).waitFor();
    // A guest scanning the table is auto-forwarded to sign-in (then the menu).
    await scanPage.waitForURL(/sign-in/, { timeout: 10_000 });
    log("Table QR link attaches the table and auto-continues to sign-in");
    await scanned.close();
    await staff.close();

    /* -------------------------------- admin ------------------------------- */
    const admin = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const adminPage = await admin.newPage();
    adminPage.setDefaultTimeout(20_000);
    await adminPage.goto(`${CONSOLE}/login`);
    await adminPage.locator("#email").fill("admin@roastco.app");
    await adminPage.locator("#password").fill("Password123!");
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await adminPage.getByText("Dashboard").first().waitFor();
    await adminPage.getByRole("link", { name: "Menu" }).first().click();
    await adminPage.getByRole("heading", { name: "Menu" }).waitFor();
    await adminPage.getByText("Caramel Latte").first().waitFor();
    log("Admin menu management lists the catalog");
    await admin.close();
  } finally {
    await browser.close();
  }

  console.log("\nSMOKE PASS");
}

main().catch((error) => {
  console.error("\nSMOKE FAIL:", error.message);
  process.exitCode = 1;
});
