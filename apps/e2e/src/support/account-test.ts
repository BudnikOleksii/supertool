import { test } from '@playwright/test';

import type { Account } from './account';

import {
  ACCOUNT_CURRENCY,
  chooseOnboardingCurrency,
  prepareAccount,
  signUp,
  skipOnboardingCategories,
} from './account';

interface AccountFixtures {
  account: Account;
}

export const accountTest = test.extend<AccountFixtures>({
  storageState: { cookies: [], origins: [] },
  account: [
    async ({ page }, use) => {
      const account = prepareAccount();

      await signUp(page, account);
      await chooseOnboardingCurrency(page, ACCOUNT_CURRENCY);
      await skipOnboardingCategories(page);

      await use(account);
    },
    { auto: true },
  ],
});
