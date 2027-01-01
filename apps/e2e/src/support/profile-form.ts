import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from './account';

export const waitForSavedFirstName = async (page: Page, account: Account): Promise<void> => {
  await expect(page.getByLabel('First name')).toHaveValue(account.firstName);
};

export const openProfileForm = async (page: Page, account: Account): Promise<void> => {
  await page.goto('/settings');
  await waitForSavedFirstName(page, account);
};

export const saveDefaultCurrency = async (
  page: Page,
  { current, next }: { current: string; next: string },
): Promise<void> => {
  await page.getByRole('combobox', { name: current }).click();
  await page.getByRole('searchbox', { name: 'Search currencies' }).fill(next);
  await page.getByRole('option', { name: next, exact: true }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your profile has been updated.')).toBeVisible();
};
