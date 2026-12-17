import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on("console", (message) => console.log("console:", message.type(), message.text().slice(0, 500)));
page.on("pageerror", (error) => console.log("pageerror:", error.message.slice(0, 800)));
await page.addInitScript(() => localStorage.setItem("roastco.welcome", "1"));
await page.goto("http://127.0.0.1:8082/sign-in");
await page.waitForTimeout(4000);
console.log("BODY:", (await page.locator("body").innerText()).slice(0, 500));
await browser.close();
