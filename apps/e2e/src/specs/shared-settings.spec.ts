import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL, WEB_URL } from '../constants/environment';
import { ACCOUNT_CURRENCY, deleteAccount, prepareAccount, signIn } from '../support/account';
import { accountTest as test } from '../support/account-test';

const SETTINGS_URL = `${HEALTH_AND_FOOD_URL}/settings`;

test.describe('settings in Health and Food', () => {
  test('changes the name and the language for both tools and keeps the currency', async ({
    page,
    account,
  }) => {
    await page.goto(HEALTH_AND_FOOD_URL);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Settings' })
      .click();
    await expect(page).toHaveURL(SETTINGS_URL);
    await expect(page.getByLabel('First name')).toHaveValue(account.firstName);
    await expect(page.getByRole('main')).not.toContainText(/currenc/iu);

    await page.getByLabel('First name').fill('Renamed');
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Ukrainian' }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your profile has been updated.')).toBeVisible();

    await page.getByRole('link', { name: 'Money Tracker' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/dashboard`);
    await expect(page.getByRole('banner').getByRole('button', { name: 'Renamed' })).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByRole('combobox', { name: 'Language' })).toContainText('Ukrainian');
    await expect(page.getByRole('combobox', { name: ACCOUNT_CURRENCY })).toBeVisible();
  });

  test('deletes the account for both tools', async ({ page, account }) => {
    await page.goto(SETTINGS_URL);
    await deleteAccount(page, account);
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await signIn(page, account);
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });
});

test.describe('settings in Health and Food before the onboarding', () => {
  test('saves the form and leaves the onboarding unfinished', async ({ page, context }) => {
    await context.clearCookies();
    await page.goto(SETTINGS_URL);
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);

    const newAccount = prepareAccount();
    await page.goto(`${HEALTH_AND_FOOD_URL}/sign-up`);
    await page.getByLabel('First name').fill(newAccount.firstName);
    await page.getByLabel('Email').fill(newAccount.email);
    await page.getByLabel('Password').fill(newAccount.password);
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/diary`);

    await page.getByRole('button', { name: newAccount.firstName }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
    await expect(page).toHaveURL(SETTINGS_URL);
    await expect(page.getByLabel('First name')).toHaveValue(newAccount.firstName);
    await page.getByLabel('Last name').fill('Person');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your profile has been updated.')).toBeVisible();

    await page.getByRole('link', { name: 'Money Tracker' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
  });
});
