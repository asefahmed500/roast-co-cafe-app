import { defineConfig } from "@playwright/test";

// Browser tests for the Next.js team console. Run with:
//   npx playwright test -c playwright.console.config.ts --headed
export default defineConfig({
  testDir: "./team-console/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npx wrangler dev --port 8787",
      url: "http://127.0.0.1:8787/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: "npm run dev -- -H 127.0.0.1 -p 3100",
      cwd: "./team-console",
      url: "http://127.0.0.1:3100/login",
      reuseExistingServer: true,
      timeout: 240_000,
    },
  ],
});
