import { expect, test } from "@playwright/test";

test("public landing page and authentication routes are available", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nền tảng hỗ trợ");
  await page.getByRole("link", { name: /đăng nhập/i }).first().click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Đăng nhập", exact: true })).toBeVisible();
});

test("student pilot account can sign in", async ({ page }) => {
  const email = process.env.PILOT_STUDENT_EMAIL;
  const password = process.env.PILOT_STUDENT_PASSWORD;
  test.skip(!email || !password, "Pilot student credentials are not configured");

  await page.goto("/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Mật khẩu").fill(password!);
  await page.getByRole("button", { name: /đăng nhập/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
});
