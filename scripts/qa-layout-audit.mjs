import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

// Programmatic UI audit: tap-target sizes, text overflow, off-screen elements,
// tiny fonts and horizontal page overflow on every screen.
// Run: node scripts/qa-layout-audit.mjs
const BASE = process.env.QA_BASE_URL ?? "http://127.0.0.1:8082";
const OUT = process.env.QA_AUDIT_DIR ?? "test-results/qa-audit";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const findings = [];

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 1000 },
]) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();

  const audit = async (screen) => {
    const result = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const visible = (el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.width === 0 || rect.height === 0) return false;
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
        return rect.right > 0 && rect.left < vw && rect.bottom > 0 && rect.top < vh;
      };
      const smallTargets = [];
      const overflowingText = [];
      const tinyFonts = [];
      document
        .querySelectorAll('[role="button"],[role="tab"],[role="radio"],[role="link"],button,input,textarea')
        .forEach((el) => {
          if (!visible(el)) return;
          const rect = el.getBoundingClientRect();
          if (rect.width < 40 || rect.height < 40) {
            smallTargets.push({
              label: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40),
              w: Math.round(rect.width),
              h: Math.round(rect.height),
            });
          }
        });
      document.querySelectorAll("span,div,p").forEach((el) => {
        if (!visible(el) || el.children.length > 0) return;
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
          overflowingText.push({ text: (el.textContent || "").trim().slice(0, 48), scroll: el.scrollWidth, client: el.clientWidth });
        }
        const size = Number.parseFloat(getComputedStyle(el).fontSize);
        const text = (el.textContent || "").trim();
        if (text && size < 11) tinyFonts.push({ text: text.slice(0, 40), size });
      });
      return {
        overflowX: document.documentElement.scrollWidth - vw,
        overflowY: document.documentElement.scrollHeight - vh,
        smallTargets,
        overflowingText,
        tinyFonts,
      };
    });
    findings.push({ viewport: viewport.name, screen, ...result });
    console.log(`[${viewport.name}] ${screen}: overflowX=${result.overflowX} smallTargets=${result.smallTargets.length} overflowingText=${result.overflowingText.length} tinyFonts=${result.tinyFonts.length}`);
  };

  await page.goto(`${BASE}/welcome-one`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Next" }).waitFor();
  await audit("welcome-one");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Get started" }).waitFor();
  await audit("welcome-two");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Sign in" }).waitFor();
  await audit("sign-in");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("textbox", { name: "Full name" }).waitFor();
  await audit("sign-up");

  await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Explore demo account" }).click();
  await page.getByRole("tab", { name: "home" }).waitFor();
  await audit("home");
  await page.getByRole("button", { name: "bell" }).click();
  await audit("home-notifications");
  await page.getByRole("button", { name: "bell" }).click();

  await page.goto(`${BASE}/choose-cafe`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Confirm café" }).waitFor();
  await audit("choose-cafe");
  await page.getByRole("button", { name: "Confirm café" }).click();

  await page.getByRole("tab", { name: "menu" }).click();
  await audit("menu");
  await page.getByRole("button", { name: "Caramel Latte", exact: true }).click();
  await audit("item-detail");
  await page.getByRole("button", { name: /Add to bag ·/ }).click();
  await audit("bag");
  await page.getByRole("button", { name: /^Checkout ·/ }).click();
  await audit("checkout");
  await page.getByRole("button", { name: /^Place order ·/ }).click();
  await page.getByText(/Order #\d+/).waitFor();
  await audit("order-tracking");
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByRole("tab", { name: "profile" }).click();
  await audit("profile");
  await page.getByRole("button", { name: "Favourites" }).click();
  await audit("favorites");
  await page.getByRole("button", { name: "back" }).click();
  await page.getByRole("button", { name: "Order history" }).click();
  await audit("order-history");

  await page.goto(`${BASE}/item/not-a-real-item`, { waitUntil: "domcontentloaded" });
  await page.getByText("Item unavailable").waitFor();
  await audit("item-unavailable");

  await context.close();
}

writeFileSync(`${OUT}/audit.json`, JSON.stringify(findings, null, 2));
await browser.close();
console.log(`\nSaved ${OUT}/audit.json`);
