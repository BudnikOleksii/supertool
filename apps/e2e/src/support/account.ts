import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export interface Account {
  firstName: string;
  email: string;
  password: string;
}

export const ACCOUNT_CURRENCY = 'UAH';

const ACCOUNT_FIRST_NAME = 'Tester';
const ACCOUNT_PASSWORD = 'tester-initial-password';

export const prepareAccount = (): Account => ({
  firstName: ACCOUNT_FIRST_NAME,
  email: `e2e-${randomUUID()}@supertool.test`,
  password: ACCOUNT_PASSWORD,
});

export const signUp = async (page: Page, account: Account): Promise<void> => {
  await page.goto('/sign-up');
  await page.getByLabel('First name').fill(account.firstName);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
};

export const signIn = async (page: Page, account: Account): Promise<void> => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

export const deleteAccount = async (page: Page, account: Account): Promise<void> => {
  await page.getByRole('button', { name: 'Delete account' }).click();

  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel(`Type ${account.email} to confirm`).fill(account.email);
  await dialog.getByRole('button', { name: 'Delete my account' }).click();
};

export const signOut = async (page: Page, account: Account): Promise<void> => {
  await page.getByRole('button', { name: account.firstName }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
};

export const chooseOnboardingCurrency = async (page: Page, currency: string): Promise<void> => {
  await page.getByRole('combobox', { name: 'Select a currency' }).click();
  await page.getByRole('searchbox', { name: 'Search currencies' }).fill(currency);
  await page.getByRole('option', { name: currency, exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Set up your categories' })).toBeVisible();
};

export const skipOnboardingCategories = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
};
