import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from './account';

const waitForSavedFirstName = async (page: Page, account: Account): Promise<void> => {
  await expect(page.getByLabel('First name')).toHaveValue(account.firstName);
};

export const openProfileForm = async (page: Page, account: Account): Promise<void> => {
  await page.goto('/settings');
  await waitForSavedFirstName(page, account);
};
