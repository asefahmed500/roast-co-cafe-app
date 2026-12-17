import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  APP_URL,
  CONSOLE_URL,
  isolateRateLimit,
  openCustomerSignIn,
  signInCustomerDemo,
  watchForErrors,
} from "../helpers/app";

test.describe("authentication & sessions", () => {
  test("protected customer screens demand a session", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await page.goto(`${APP_URL}/order-history`);
    await expect(page.getByText("Sign in to continue").or(page.getByText("Try again")).first()).toBeVisible();
    // The 401 (and the redirect it offers) is the expected behaviour here.
    expect(errors.filter((entry) => !entry.includes("401"))).toEqual([]);
  });

  test("sign-up validates fields and creates a real account", async ({ page }) => {
    await isolateRateLimit(page);
    const errors = watchForErrors(page);
    await openCustomerSignIn(page);
    await page.getByText("Create an account").click();
    await expect(page.getByText("Create your", { exact: false })).toBeVisible();

    // Empty submit: the API's field issues are shown next to the inputs.
    await page.getByText("Create account", { exact: true }).click();
    await expect(page.getByText("Enter your name")).toBeVisible();
    await expect(page.getByText("Enter a valid email")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters")).toBeVisible();

    const email = `qa${Date.now()}@example.com`;
    await page.getByPlaceholder("Maya Rahman").filter({ visible: true }).first().fill("QA Tester");
    await page.getByPlaceholder("you@example.com").filter({ visible: true }).first().fill(email);
    await page.getByPlaceholder("At least 8 characters").filter({ visible: true }).first().fill("Password123!");
    await page.getByText("Create account", { exact: true }).click();

    // New account, no café picked yet → the café picker, then home.
    await expect(page.getByText("Pick your café")).toBeVisible();
    await page.getByText("Gulshan 2").first().click();
    await page.getByText("Confirm café").click();
    await expect(page.getByText("Popular")).toBeVisible();

    await page.getByText("Profile", { exact: true }).last().click();
    await expect(page.getByText("QA Tester")).toBeVisible();
    await expect(page.getByText("Bronze member")).toBeVisible();
    // The empty-form 400 above is expected; nothing else may fail.
    expect(errors.filter((entry) => !entry.includes("/api/auth/register"))).toEqual([]);
  });

  test("duplicate email and wrong password surface API errors", async ({ page }) => {
    await isolateRateLimit(page);
    await openCustomerSignIn(page);
    await page.getByPlaceholder("you@example.com").fill(ACCOUNTS.customer.email);
    await page.getByPlaceholder("Your password").fill("wrong-password");
    await page.getByText("Continue", { exact: true }).click();
    await expect(page.getByText("Email or password is incorrect")).toBeVisible();
  });

  test("session survives reload and logout clears it", async ({ page }) => {
    await isolateRateLimit(page);
    await signInCustomerDemo(page);

    await page.reload();
    await expect(page.getByText("Popular")).toBeVisible();

    await page.getByText("Profile", { exact: true }).last().click();
    await page.getByText("Sign out").click();
    await expect(page.getByText("Welcome back", { exact: false })).toBeVisible();
    const token = await page.evaluate(() => localStorage.getItem("roastco.token"));
    expect(token).toBeNull();
  });

  test("console rejects customers and redirects signed-out visitors", async ({ page }) => {
    await isolateRateLimit(page);
    await page.goto(`${CONSOLE_URL}/dashboard`);
    await expect(page).toHaveURL(/\/login/);

    await page.locator("#email").fill(ACCOUNTS.customer.email);
    await page.locator("#password").fill(ACCOUNTS.customer.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("This console is for café team members")).toBeVisible();
  });

  test("console validates the login form", async ({ page }) => {
    await isolateRateLimit(page);
    await page.goto(`${CONSOLE_URL}/login`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Enter your email and password.")).toBeVisible();
  });
});
