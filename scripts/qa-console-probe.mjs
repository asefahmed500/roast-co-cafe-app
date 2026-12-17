import { chromium } from "@playwright/test";

const BASE = process.env.QA_BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const logs = [];
page.on("console", (message) => logs.push(`${message.type()}: ${message.text()}`));
page.on("pageerror", (error) => logs.push(`pageerror: ${error.message}`));

for (let attempt = 0; attempt < 90; attempt++) {
  try {
    const response = await fetch(`${BASE}/login`);
    if (response.ok) break;
  } catch {
    // server still starting
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
console.log("URL:", page.url());
console.log("BODY TEXT:", (await page.locator("body").innerText()).slice(0, 2000));
console.log("INPUTS:", await page.locator("input").count());
console.log("LABELS:", JSON.stringify(await page.locator("label").allInnerTexts()));
console.log("LOGS:", logs.join("\n").slice(0, 5000));
await browser.close();
