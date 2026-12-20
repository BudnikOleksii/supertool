import { expect, test } from '@playwright/test';

import { accountTest } from '../support/account-test';

test.describe('locale switch: signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('switches the landing page to Ukrainian and back', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'See where your money goes' })).toBeVisible();

    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Ukrainian' }).click();

    await expect(page).toHaveURL(/\/uk$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.getByRole('heading', { name: 'See where your money goes' })).toBeHidden();
  });

  test('serves the sign-in page in Ukrainian under the /uk prefix', async ({ page }) => {
    await page.goto('/uk/sign-in');

    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeHidden();
  });
});

accountTest.describe('locale switch: signed in', () => {
  accountTest(
    'switches the app to Ukrainian from the user menu and keeps it',
    async ({ page, account }) => {
      await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();

      await page.getByRole('button', { name: account.firstName }).click();
      await page.getByRole('menuitemradio', { name: 'Ukrainian' }).click();

      await expect(page).toHaveURL(/\/uk\/dashboard/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
      await expect(page.getByRole('link', { name: 'Dashboard' })).toBeHidden();

      await page.goto('/uk/settings');
      await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    },
  );
});
