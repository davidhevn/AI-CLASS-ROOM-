import { test, expect } from '@playwright/test';

test.describe('Profile Updates', () => {
  test.skip('user can update full name', async ({ page }) => {
    // Red: Define the seam
    const email = process.env.PILOT_STUDENT_EMAIL;
    const password = process.env.PILOT_STUDENT_PASSWORD;
    if (!email || !password) return; // Skip if no auth

    // Login
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mật khẩu").fill(password);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Navigate to profile
    await page.goto('/dashboard/profile');
    
    // Edit name
    const nameInput = page.locator('#profile-fullname');
    await nameInput.fill('Updated Name');
    
    // Save
    await page.locator('#btn-save-profile').click();
    
    // Verify toast
    await expect(page.locator('text=Đã lưu thông tin thành công!')).toBeVisible();
  });
});
