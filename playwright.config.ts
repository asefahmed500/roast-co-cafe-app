import { defineConfig } from "@playwright/test";

/**
 * End-to-end suite for the three surfaces (customer app, team console, API).
 *
 * Expects the local stack to be running:
 *   npm run worker:dev                     → http://127.0.0.1:8787
 *   npx serve dist -l 8082 --single         → http://127.0.0.1:8082
 *   cd team-console && npm run start -- -p 3001
 *
 * Run:  npx playwright test          (headless)
 *       npm run test:e2e           (headed, real Chrome)
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // One worker: the tests share one local D1 database.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    channel: "chrome",
    headless: process.env.HEADLESS === "1",
    viewport: { width: 1440, height: 1000 },
    actionTimeout: 15_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  outputDir: "test-results/playwright",
  // The runner owns the stack for the whole session so no server dies mid-run.
  webServer: [
    {
      command: "npx wrangler dev --port 8787",
      url: "http://127.0.0.1:8787/api/health",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npx serve dist -l 8082 --single --no-clipboard",
      url: "http://127.0.0.1:8082",
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: "npm run start -- -p 3100",
      cwd: "team-console",
      url: "http://127.0.0.1:3100/login",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
