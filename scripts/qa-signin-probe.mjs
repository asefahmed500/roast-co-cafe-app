import { chromium } from "@playwright/test";

const BASE = process.env.QA_BASE_URL ?? "http://127.0.0.1:8082";
const browser = await chromium.launch({ channel: "chrome", headless: true });

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 1000 },
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Sign in" }).waitFor();

  const probe = await page.evaluate(() => {
    const describe = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        tag: el.tagName,
        text: (el.textContent || "").trim().slice(0, 40),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        fontSize: s.fontSize,
        lineHeight: s.lineHeight,
        background: s.backgroundColor,
        color: s.color,
      };
    };
    const bigText = [...document.querySelectorAll("span,div,p")]
      .filter((el) => el.children.length === 0 && (el.textContent || "").trim())
      .map((el) => ({ el, size: Number.parseFloat(getComputedStyle(el).fontSize) }))
      .sort((a, b) => b.size - a.size)
      .slice(0, 5)
      .map(({ el }) => describe(el));
    return {
      viewport: { w: innerWidth, h: innerHeight },
      html: { scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight },
      body: describe(document.body),
      root: describe(document.getElementById("root")),
      biggestText: bigText,
      signInButton: describe([...document.querySelectorAll('[role="button"]')].find((el) => (el.getAttribute("aria-label") || "") === "Sign in")),
    };
  });
  console.log(`--- ${viewport.name} ---`);
  console.log(JSON.stringify(probe, null, 1));
  await context.close();
}
await browser.close();
