import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

// Captures every screen for the visual QA pass. Run: node scripts/qa-screenshots.mjs
const BASE = process.env.QA_BASE_URL ?? "http://127.0.0.1:8082";
const OUT = process.env.QA_SHOTS_DIR ?? "test-results/qa-screens";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();

let n = 0;
const shot = async (name) => {
  n += 1;
  const file = `${OUT}/${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file });
  console.log(file);
};

await page.goto(`${BASE}/welcome-one`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Next" }).waitFor();
await shot("welcome-one");

await page.getByRole("button", { name: "Next" }).click();
await page.getByRole("button", { name: "Get started" }).waitFor();
await shot("welcome-two");

await page.getByRole("button", { name: "Get started" }).click();
await page.getByRole("button", { name: "Sign in" }).waitFor();
await shot("sign-in");

await page.getByRole("button", { name: "Sign in" }).click();
await page.getByText("Enter a valid email address").waitFor();
await shot("sign-in-validation");

await page.getByRole("button", { name: "Create account" }).click();
await page.getByRole("textbox", { name: "Full name" }).waitFor();
await shot("sign-up");

await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Explore demo account" }).click();
await page.getByRole("tab", { name: "home" }).waitFor();
await shot("home");

await page.getByRole("button", { name: "bell" }).click();
await page.getByText("Order updates").waitFor();
await shot("home-notifications");

await page.goto(`${BASE}/choose-cafe`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Confirm café" }).waitFor();
await shot("choose-cafe");

await page.getByRole("button", { name: "Confirm café" }).click();
await page.getByRole("tab", { name: "menu" }).click();
await page.getByText("Hot coffee").waitFor();
await shot("menu");

await page.getByRole("button", { name: "Caramel Latte", exact: true }).click();
await page.getByText("Size").waitFor();
await shot("item-detail");

await page.getByRole("button", { name: /Add to bag ·/ }).click();
await page.getByText("Subtotal").waitFor();
await shot("bag");

await page.getByRole("button", { name: /^Checkout ·/ }).click();
await page.getByText("Pickup time").waitFor();
await shot("checkout");

await page.getByRole("button", { name: /^Place order ·/ }).click();
await page.getByText(/Order #\d+/).waitFor();
await shot("order-tracking");

await page.getByRole("button", { name: "Back to home" }).click();
await page.getByRole("tab", { name: "profile" }).click();
await page.getByText("Coffee card").waitFor();
await shot("profile");

await page.getByRole("button", { name: "Favourites" }).click();
await page.getByText("Saved for your next visit").waitFor();
await shot("favorites");

await page.getByRole("button", { name: "back" }).click();
await page.getByRole("button", { name: "Order history" }).click();
await page.getByText(/Order #\d+/).first().waitFor();
await shot("order-history");

await page.goto(`${BASE}/item/not-a-real-item`, { waitUntil: "domcontentloaded" });
await page.getByText("Item unavailable").waitFor();
await shot("item-unavailable");

await page.route("**/api/menu", (route) => route.abort());
await page.route("**/api/cafes", (route) => route.abort());
await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
await page.getByText("Offline menu", { exact: false }).waitFor({ timeout: 20_000 });
await shot("home-offline");

await browser.close();

