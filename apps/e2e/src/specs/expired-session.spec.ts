import type { Browser, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from '../support/account';

import { signIn, signOut } from '../support/account';
import { accountTest as test } from '../support/account-test';
import { openProfileForm } from '../support/profile-form';
import {
  importSampleTransactions,
  openSampleTransactionList,
  SAMPLE_TRANSACTION_COUNT,
  uploadSampleFile,
} from '../support/sample-transactions';

const EXPIRED_SESSION_TEXT = 'Your session has expired. Sign in again to continue.';
const NEW_PASSWORD = 'tester-changed-password';

interface ExpireSessionParams {
  browser: Browser;
  page: Page;
  account: Account;
}

const revokeSessionOnServer = async ({
  browser,
  page,
  account,
}: ExpireSessionParams): Promise<void> => {
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  const otherPage = await context.newPage();

  await otherPage.goto('/dashboard');
  await signOut(otherPage, account);
  await context.close();
};

const dropSessionCookie = async ({ page }: ExpireSessionParams): Promise<void> => {
  await page.context().clearCookies({ name: /session_token/ });
};

test.describe('expired session on a mutation surface', () => {
  for (const { name, expireSession } of [
    { name: 'the server ended the session', expireSession: revokeSessionOnServer },
    { name: 'the browser dropped the cookie', expireSession: dropSessionCookie },
  ]) {
    test(`keeps the typed transaction and links to sign-in when ${name}`, async ({
      browser,
      page,
      account,
    }) => {
      await importSampleTransactions(page);
      await page.goto('/transactions/new');
      await page.getByLabel('Amount').fill('199.99');
      await page.getByRole('combobox', { name: 'Category' }).click();
      await page
        .getByRole('listbox', { name: 'Category' })
        .getByRole('option', { name: 'Transport' })
        .click();
      await page
        .getByRole('listbox', { name: 'Transport' })
        .getByRole('option', { name: 'Taxi' })
        .click();
      await page.getByLabel('Note').fill('Airport shuttle');
      await expireSession({ browser, page, account });
      await page.getByRole('button', { name: 'Add transaction' }).click();

      const message = page.getByRole('main').getByRole('alert');
      await expect(message).toHaveText(EXPIRED_SESSION_TEXT);
      await expect(page).toHaveURL(/\/transactions\/new/);
      await expect(page.getByLabel('Amount')).toHaveValue('199.99');
      await expect(page.getByLabel('Note')).toHaveValue('Airport shuttle');
      await expect(page.getByRole('combobox', { name: 'Category' })).toContainText('Taxi');

      await message.getByRole('link', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(/\/sign-in/);
      await signIn(page, account);
      await expect(page).toHaveURL(/\/dashboard/);
    });
  }

  test('keeps the typed category and links to sign-in', async ({ browser, page, account }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await revokeSessionOnServer({ browser, page, account });
    await page.getByRole('button', { name: 'Create category' }).click();

    const message = page.getByRole('main').getByRole('alert');
    await expect(message).toHaveText(EXPIRED_SESSION_TEXT);
    await expect(page.getByLabel('Name')).toHaveValue('Pets');

    await message.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('keeps the typed profile name and links to sign-in', async ({ browser, page, account }) => {
    await openProfileForm(page, account);
    await page.getByLabel('First name').fill('Renamed');
    await revokeSessionOnServer({ browser, page, account });
    await page.getByRole('button', { name: 'Save changes' }).click();

    const message = page.getByRole('main').getByRole('alert');
    await expect(message).toHaveText(EXPIRED_SESSION_TEXT);
    await expect(page.getByLabel('First name')).toHaveValue('Renamed');

    await message.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('shows the message for an import and imports nothing', async ({
    browser,
    page,
    account,
  }) => {
    await page.goto('/transactions/import');
    await uploadSampleFile(page);
    await revokeSessionOnServer({ browser, page, account });
    await page
      .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
      .click();

    await expect(page.getByRole('main').getByRole('alert')).toHaveText(EXPIRED_SESSION_TEXT);

    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
    await signIn(page, account);
    await expect(page).toHaveURL(/\/dashboard/);
    await openSampleTransactionList(page);
    await expect(page.getByText('No transactions for this month')).toBeVisible();
  });

  test('shows the message for an export', async ({ browser, page, account }) => {
    await importSampleTransactions(page);
    await openSampleTransactionList(page);
    await revokeSessionOnServer({ browser, page, account });
    await page.getByRole('button', { name: 'Export' }).click();
    await page.getByRole('menuitem', { name: 'Export as CSV' }).click();

    const message = page.getByRole('main').getByRole('alert');
    await expect(message).toHaveText(EXPIRED_SESSION_TEXT);

    await message.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('shows the message for a password change and keeps the old password', async ({
    browser,
    page,
    account,
  }) => {
    await page.goto('/settings');
    await page.getByLabel('Current password').fill(account.password);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await revokeSessionOnServer({ browser, page, account });
    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByRole('main').getByRole('alert')).toHaveText(EXPIRED_SESSION_TEXT);
    await expect(page.getByLabel('Current password')).toHaveValue(account.password);

    await page.getByRole('link', { name: 'Sign in' }).click();
    await signIn(page, account);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('shows the message for an account delete and keeps the account', async ({
    browser,
    page,
    account,
  }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete account' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel(`Type ${account.email} to confirm`).fill(account.email);
    await revokeSessionOnServer({ browser, page, account });
    await dialog.getByRole('button', { name: 'Delete my account' }).click();

    await expect(dialog.getByRole('alert')).toHaveText(EXPIRED_SESSION_TEXT);

    await dialog.getByRole('link', { name: 'Sign in' }).click();
    await signIn(page, account);
    await expect(page).toHaveURL(/\/dashboard/);
  });
});

test('an expired session on a page sends the user to sign-in', async ({
  browser,
  page,
  account,
}) => {
  await page.goto('/dashboard');
  await revokeSessionOnServer({ browser, page, account });
  await page.goto('/categories');

  await expect(page).toHaveURL(/\/sign-in/);
});
