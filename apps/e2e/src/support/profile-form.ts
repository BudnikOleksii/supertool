import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from './account';

// The server sends the field empty, and hydration writes the saved name into it. Before that,
// `fill()` can select the empty field and then type behind the name.
export const openProfileForm = async (page: Page, account: Account): Promise<void> => {
  await page.goto('/settings');
  await expect(page.getByLabel('First name')).toHaveValue(account.firstName);
};
