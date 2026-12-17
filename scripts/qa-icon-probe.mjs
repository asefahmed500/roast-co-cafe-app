import { chromium } from "@playwright/test";

const BASE = process.env.QA_BASE_URL ?? "http://127.0.0.1:8082";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Explore demo account" }).click();
await page.getByRole("tab", { name: "home" }).waitFor();

const icons = await page.evaluate(() => {
  const dump = (el) => {
    if (!el) return null;
    const svg = el.querySelector("svg") ?? el;
    const path = svg.querySelector("path");
    const svgStyle = getComputedStyle(svg);
    const pathStyle = path ? getComputedStyle(path) : null;
    return {
      html: svg.outerHTML.slice(0, 400),
      svg: { fill: svgStyle.fill, stroke: svgStyle.stroke, color: svgStyle.color },
      path: pathStyle ? { fill: pathStyle.fill, stroke: pathStyle.stroke, strokeWidth: pathStyle.strokeWidth } : null,
    };
  };
  const targets = [...document.querySelectorAll('[role="tab"]')].slice(0, 4);
  return targets.map((el) => ({ label: el.getAttribute("aria-label"), ...dump(el) }));
});

console.log(JSON.stringify(icons, null, 1));
await browser.close();
