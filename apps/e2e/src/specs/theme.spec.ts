import { expect, test } from '@playwright/test';

test.describe('theme switch', () => {
  test('switches to dark from the user menu and keeps it after a reload', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByRole('banner').getByRole('button', { name: 'Operator' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('switches back to light', async ({ page }) => {
    await page.addInitScript(() => {
      if (globalThis.localStorage.getItem('theme') === null) {
        globalThis.localStorage.setItem('theme', 'dark');
      }
    });
    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('banner').getByRole('button', { name: 'Operator' }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('follows the system colour scheme by default', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/dashboard');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('theme switch: signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('switches the landing page theme with the header select', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'Theme' }).click();
    await page.getByRole('option', { name: 'Dark' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
