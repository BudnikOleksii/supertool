import { expect, test } from '@playwright/test';

import {
  chooseOnboardingCurrency,
  prepareAccount,
  signUp,
  skipOnboardingCategories,
} from '../support/account';
import {
  openSampleTransactionList,
  SAMPLE_TRANSACTION_COUNT,
  uploadSampleFile,
} from '../support/sample-transactions';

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

  test('opens the categories only after a currency is saved, and keeps the currency', async ({
    page,
  }) => {
    await signUp(page, prepareAccount());
    await page.goto('/onboarding?step=categories');
    await expect(page.getByRole('heading', { name: 'Choose your currency' })).toBeVisible();

    await chooseOnboardingCurrency(page, 'EUR');
    await page.goto('/onboarding');

    await expect(page.getByRole('heading', { name: 'Choose your currency' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'EUR' })).toBeVisible();
  });

  test('can be finished without any category', async ({ page }) => {
    await signUp(page, prepareAccount());
    await chooseOnboardingCurrency(page, 'EUR');
    await skipOnboardingCategories(page);

    await page.goto('/categories');
    await expect(page.getByText('No categories yet')).toBeVisible();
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

  test('completes with an imported file instead of the default categories', async ({ page }) => {
    await signUp(page, prepareAccount());
    await chooseOnboardingCurrency(page, 'UAH');

    await uploadSampleFile(page);
    await page
      .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
      .click();
    await expect(page.getByText(`${SAMPLE_TRANSACTION_COUNT} transactions imported`)).toBeVisible();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await openSampleTransactionList(page);
    await expect(page.getByText('UAH 120.50')).toBeVisible();
  });
});
