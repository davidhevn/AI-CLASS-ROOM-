import { test, expect } from '@playwright/test';

test.describe('Landing Page', () => {
  test('displays hero section and navigation correctly', async ({ page }) => {
    // RED: We will test for the exact text and navigation links
    await page.goto('/');
    
    // Verify Hero title
    await expect(page.locator('h1')).toContainText('Nền tảng hỗ trợ');
    await expect(page.locator('h1')).toContainText('dạy và học');
    
    // Verify Features section title
    await expect(page.locator('text=Tính năng nổi bật')).toBeVisible();

    // Verify Login button exists and works (using hero login as nav is hidden on mobile)
    const loginBtn = page.locator('#hero-login');
    await expect(loginBtn).toBeVisible();
    
    // Click login and wait for navigation
    await loginBtn.click();
    await expect(page).toHaveURL(/.*\/login/);
  });
});

