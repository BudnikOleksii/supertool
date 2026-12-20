import { expect, test } from '@playwright/test';

import { chooseOnboardingCurrency, prepareAccount, signUp } from '../support/account';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('onboarding', () => {
  test('requires a currency before continuing', async ({ page }) => {
    await signUp(page, prepareAccount());
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByText('Choose a currency to continue.')).toBeVisible();
  });

  test('keeps a new account on onboarding until it is completed', async ({ page }) => {
    await signUp(page, prepareAccount());
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/onboarding/);
  });

  test('completes with a currency and the default categories', async ({ page }) => {
    await signUp(page, prepareAccount());
    await chooseOnboardingCurrency(page, 'EUR');

    await page.getByRole('button', { name: 'Use default categories' }).click();
    await expect(page.getByText('Default categories added')).toBeVisible();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No activity this month' })).toBeVisible();

    await page.goto('/categories');
    await expect(page.getByRole('link', { name: 'Edit' }).first()).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByRole('combobox', { name: 'EUR' })).toBeVisible();

    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
