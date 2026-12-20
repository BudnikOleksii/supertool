import { expect, test as setup } from '@playwright/test';

import { OPERATOR, OPERATOR_STORAGE_STATE_PATH } from '../constants/environment';

setup('sign in as the seeded operator and store the session', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(OPERATOR.email);
  await page.getByLabel('Password').fill(OPERATOR.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard/);

  await page.context().storageState({ path: OPERATOR_STORAGE_STATE_PATH });
});
