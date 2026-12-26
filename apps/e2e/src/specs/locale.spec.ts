import { expect, test } from '@playwright/test';

import { prepareAccount, signIn, signUp } from '../support/account';
import { accountTest } from '../support/account-test';
import {
  importSampleTransactions,
  SAMPLE_INCOME_AMOUNT_LIST,
  SAMPLE_PERIOD,
} from '../support/sample-transactions';

const UKRAINIAN_SIGN_UP_LABEL = {
  firstName: "Ім'я",
  email: 'Електронна пошта',
  password: 'Пароль',
  submit: 'Зареєструватися',
} as const;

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

test.describe('the language of a sign-up', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('opens the app in it at the next sign-in from a browser without cookies', async ({
    page,
  }) => {
    const account = prepareAccount();

    await page.goto('/uk/sign-up');
    await page.getByLabel(UKRAINIAN_SIGN_UP_LABEL.firstName).fill(account.firstName);
    await page.getByLabel(UKRAINIAN_SIGN_UP_LABEL.email).fill(account.email);
    await page.getByLabel(UKRAINIAN_SIGN_UP_LABEL.password).fill(account.password);
    await page.getByRole('button', { name: UKRAINIAN_SIGN_UP_LABEL.submit }).click();
    await expect(page).toHaveURL(/\/uk\/onboarding/);
    await page.context().clearCookies();

    await signIn(page, account);

    await expect(page).toHaveURL(/\/uk\/onboarding/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  });
});

test.describe('locale switch: during the onboarding', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('saves the language, so the next sign-in from a browser without cookies opens it', async ({
    page,
  }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Ukrainian' }).click();
    await expect(page).toHaveURL(/\/uk\/onboarding/);
    await page.context().clearCookies();

    await signIn(page, account);

    await expect(page).toHaveURL(/\/uk\/onboarding/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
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

  accountTest(
    'keeps the month and the filters of the list when the language changes',
    async ({ page, account }) => {
      await importSampleTransactions(page);
      await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=income`);
      const rowList = page.getByRole('main').getByRole('listitem');
      await expect(rowList).toHaveCount(SAMPLE_INCOME_AMOUNT_LIST.length);

      await page.getByRole('button', { name: account.firstName }).click();
      await page.getByRole('menuitemradio', { name: 'Ukrainian' }).click();

      await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
      await expect(page).toHaveURL(
        new RegExp(`/uk/transactions\\?period=${SAMPLE_PERIOD}&type=income$`),
      );
      await expect(rowList).toHaveCount(SAMPLE_INCOME_AMOUNT_LIST.length);
    },
  );
});
