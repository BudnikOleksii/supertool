import { expect } from '@playwright/test';

import { signIn, signOut } from '../support/account';
import { accountTest as test } from '../support/account-test';

const NEW_PASSWORD = 'tester-changed-password';

test.describe('settings', () => {
  test('updates the profile name', async ({ page }) => {
    await page.goto('/settings');
    await page.getByLabel('First name').fill('Renamed');
    await page.getByLabel('Last name').fill('Person');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Your profile has been updated.')).toBeVisible();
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
});
