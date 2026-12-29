import { expect, test } from '@playwright/test';

import {
  chooseOnboardingCurrency,
  prepareAccount,
  signUp,
  skipOnboardingCategories,
} from '../support/account';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import {
  openSampleTransactionList,
  SAMPLE_TRANSACTION_COUNT,
  uploadSampleFile,
} from '../support/sample-transactions';
import { expectSmallSpaceBetweenChildren } from '../support/small-space';

const EMPTY_DASHBOARD_HEADING_LIST = [
  'Dashboard',
  'No activity this month',
  'No expenses in this period',
  'No expenses this month',
  'No spending in this period',
  'No activity in this period',
  'No transactions in this period',
];

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('onboarding', () => {
  test('requires a currency before continuing', async ({ page }) => {
    await signUp(page, prepareAccount());
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByText('Choose a currency to continue.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Choose your currency' })).toBeVisible();
    await expectNoSkippedHeadingLevel(page);
  });

  test('chooses a currency with the keyboard alone', async ({ page }) => {
    await signUp(page, prepareAccount());
    const field = page.getByRole('combobox', { name: 'Select a currency' });
    await field.focus();
    await page.keyboard.press('ArrowDown');

    const search = page.getByRole('searchbox', { name: 'Search currencies' });
    await expect(search).toBeFocused();
    const firstOptionId = await page.getByRole('option').first().getAttribute('id');
    expect(firstOptionId).not.toBeNull();
    await expect(search).toHaveAttribute('aria-activedescendant', firstOptionId ?? '');

    await page.keyboard.type('EUR');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox', { name: 'EUR' })).toBeFocused();
    await page.getByRole('button', { name: 'Continue' }).press('Enter');

    await expect(page.getByRole('heading', { name: 'Set up your categories' })).toBeVisible();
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
    await expectNoSkippedHeadingLevel(page);

    await page.getByRole('button', { name: 'Use default categories' }).click();
    const resultTitle = page.getByText('Default categories added');
    await expect(resultTitle).toBeVisible();
    await expectSmallSpaceBetweenChildren(resultTitle.locator('..'), 'column');

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading')).toHaveText(EMPTY_DASHBOARD_HEADING_LIST);
    await expectNoSkippedHeadingLevel(page);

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
    await expect(page.getByRole('heading', { name: 'Import preview' })).toBeVisible();
    await expectNoSkippedHeadingLevel(page);
    await page
      .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
      .click();
    await expect(page.getByText(`${SAMPLE_TRANSACTION_COUNT} transactions imported`)).toBeVisible();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await openSampleTransactionList(page);
    await expect(page.getByText('UAH 120.50')).toBeVisible();
  });

  test('shows a new preview when the default categories are added after the preview', async ({
    page,
  }) => {
    await signUp(page, prepareAccount());
    await chooseOnboardingCurrency(page, 'UAH');
    await uploadSampleFile(page);

    const categoryList = page.getByRole('region', { name: 'Import preview' }).getByRole('listitem');
    await expect(categoryList.filter({ hasText: 'Salary' })).toBeVisible();

    await page.getByRole('button', { name: 'Use default categories' }).click();
    await expect(page.getByText('Default categories added')).toBeVisible();
    const importButton = page.getByRole('button', {
      name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions`,
    });
    await importButton.click();

    await expect(
      page.getByText('The data changed after the preview, so nothing was imported.'),
    ).toBeVisible();
    await expect(categoryList).toHaveText(['Groceries', 'Freelance', 'Market']);

    await importButton.click();
    await expect(page.getByText(`${SAMPLE_TRANSACTION_COUNT} transactions imported`)).toBeVisible();
  });
});
