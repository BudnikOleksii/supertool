import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { WEB_URL } from '../constants/environment';
import { signIn, signOut } from '../support/account';
import { accountTest as test } from '../support/account-test';
import { failToSave, loseConnection, restoreConnection } from '../support/lost-connection';
import { openProfileForm } from '../support/profile-form';

const ONE_MESSAGE = 1;
const NEW_PASSWORD = 'tester-changed-password';
const DELETE_FAILED_TEXT = 'Failed to delete account. Please try again.';
const SESSION_COOKIE = 'better-auth.session_token';
const SECURE_SESSION_COOKIE = `__Secure-${SESSION_COOKIE}`;
const HOST_SESSION_COOKIE = `__Host-${SESSION_COOKIE}`;
const OTHER_COOKIE = '__Secure-other';
const EXPIRED_COOKIE = 'Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT';

const getCookieNameList = async (page: Page): Promise<string[]> => {
  const cookieList = await page.context().cookies(WEB_URL);

  return cookieList.map((cookie) => cookie.name);
};

test.describe('settings', () => {
  test('updates the profile name', async ({ page, account }) => {
    await openProfileForm(page, account);
    await page.getByLabel('First name').fill('Renamed');
    await page.getByLabel('Last name').fill('Person');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Your profile has been updated.')).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: /Renamed/ })).toBeVisible();
  });

  test('keeps the typed names while the connection is lost, and then saves them', async ({
    page,
    account,
  }) => {
    await openProfileForm(page, account);
    await page.getByLabel('First name').fill('Renamed');
    await page.getByLabel('Last name').fill('Person');

    await loseConnection(page);
    await failToSave(page, 'Save changes');
    await expect(page.getByLabel('First name')).toHaveValue('Renamed');
    await expect(page.getByLabel('Last name')).toHaveValue('Person');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your profile has been updated.')).toBeVisible();
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(ONE_MESSAGE);
    await expect(page.getByRole('banner').getByRole('button', { name: /Renamed/ })).toBeVisible();
  });

  test('rejects a password change with a wrong current password', async ({ page }) => {
    await page.goto('/settings');
    await page.getByLabel('Current password').fill('not-the-current-password');
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByText('Your current password is incorrect')).toBeVisible();
  });

  test('changes the password and signs in with the new one', async ({ page, account }) => {
    await page.goto('/settings');
    await page.getByLabel('Current password').fill(account.password);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByText('Your password has been updated.')).toBeVisible();

    await signOut(page, account);
    await signIn(page, account);
    await expect(page.getByText('Invalid email or password')).toBeVisible();

    await signIn(page, { ...account, password: NEW_PASSWORD });
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('shows the generic error when the password change gets no answer', async ({
    page,
    account,
  }) => {
    await page.route('**/api/v1/auth/change-password', (route) => route.abort());
    await page.goto('/settings');
    await page.getByLabel('Current password').fill(account.password);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();

    await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Change password' })).toBeEnabled();
    await expect(page.getByText('Your password has been updated.')).toBeHidden();
  });

  test('deletes the account after typing the email to confirm', async ({ page, account }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete account' }).click();

    const dialog = page.getByRole('alertdialog');
    const confirmButton = dialog.getByRole('button', { name: 'Delete my account' });
    await expect(confirmButton).toBeDisabled();

    await dialog.getByLabel(`Type ${account.email} to confirm`).fill('someone-else@supertool.test');
    await expect(dialog.getByText('Email address does not match.')).toBeVisible();
    await expect(confirmButton).toBeDisabled();

    await dialog.getByLabel(`Type ${account.email} to confirm`).fill(account.email);
    await confirmButton.click();

    await expect(page).toHaveURL(/\/sign-in/);
    const cookieList = await page.context().cookies();
    expect(cookieList.filter(({ name }) => name.includes('better-auth'))).toEqual([]);

    await signIn(page, account);
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });

  test('keeps the dialog and its focus while the connection is lost, and then deletes the account', async ({
    page,
    account,
  }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete account' }).click();
    const dialog = page.getByRole('alertdialog');
    const confirmButton = dialog.getByRole('button', { name: 'Delete my account' });
    await dialog.getByLabel(`Type ${account.email} to confirm`).fill(account.email);

    await loseConnection(page);
    await confirmButton.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText(DELETE_FAILED_TEXT);
    await expect(confirmButton).toBeFocused();

    await restoreConnection(page);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('removes the session cookies, prefixed or not, when the account is deleted', async ({
    page,
    account,
  }) => {
    await page.context().addCookies(
      [SECURE_SESSION_COOKIE, HOST_SESSION_COOKIE, OTHER_COOKIE].map((name) => ({
        name,
        value: 'placeholder',
        domain: new URL(WEB_URL).hostname,
        path: '/',
        secure: true,
      })),
    );
    expect(await getCookieNameList(page)).toEqual(
      expect.arrayContaining([
        SESSION_COOKIE,
        SECURE_SESSION_COOKIE,
        HOST_SESSION_COOKIE,
        OTHER_COOKIE,
      ]),
    );

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete account' }).click();

    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel(`Type ${account.email} to confirm`).fill(account.email);

    const deleteResponse = page.waitForResponse(
      (candidate) =>
        candidate.request().method() === 'POST' &&
        new URL(candidate.url()).pathname === '/settings',
    );
    await dialog.getByRole('button', { name: 'Delete my account' }).click();
    const response = await deleteResponse;
    const setCookieList = await response.headerValues('set-cookie');

    expect(setCookieList.toSorted()).toEqual([
      `${HOST_SESSION_COOKIE}=; ${EXPIRED_COOKIE}; Secure`,
      `${SECURE_SESSION_COOKIE}=; ${EXPIRED_COOKIE}; Secure`,
      `${SESSION_COOKIE}=; ${EXPIRED_COOKIE}`,
    ]);
    await expect(page).toHaveURL(/\/sign-in/);

    const remainingNameList = await getCookieNameList(page);
    expect(remainingNameList).toContain(OTHER_COOKIE);
    expect(remainingNameList.filter((name) => name.includes(SESSION_COOKIE))).toEqual([]);
  });
});
