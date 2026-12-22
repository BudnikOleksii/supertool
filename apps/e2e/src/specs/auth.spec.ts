import { expect, test } from '@playwright/test';

import {
  ACCOUNT_CURRENCY,
  chooseOnboardingCurrency,
  prepareAccount,
  signIn,
  signOut,
  signUp,
  skipOnboardingCategories,
} from '../support/account';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('sign-up and sign-in', () => {
  test('redirects a signed-out visitor from a protected page to sign-in', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('shows validation errors for an empty sign-up form', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByText('First name is required')).toBeVisible();
    await expect(page.getByText('Please enter a valid email address')).toBeVisible();
    await expect(page.getByText('Password must be at least 8 characters')).toBeVisible();
  });

  test('signs up, signs out and signs back in with the same credentials', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await expect(page.getByRole('heading', { name: 'Choose your currency' })).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, account);

    await expect(page).toHaveURL(/\/onboarding/);
  });

  test('rejects a second sign-up with an email that is already registered', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await page.context().clearCookies();

    await page.goto('/sign-up');
    await page.getByLabel('First name').fill(account.firstName);
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByText('An account with this email already exists')).toBeVisible();
  });

  test('rejects sign-in with a wrong password', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await page.context().clearCookies();
    await signIn(page, { ...account, password: 'not-the-right-password' });

    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('shows the generic error when the sign-in request gets no answer', async ({ page }) => {
    await page.route('**/api/v1/auth/sign-in/email', (route) => route.abort());
    await signIn(page, prepareAccount());

    await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  test('shows the generic error when the sign-up request gets no answer', async ({ page }) => {
    const account = prepareAccount();

    await page.route('**/api/v1/auth/sign-up/email', (route) => route.abort());
    await page.goto('/sign-up');
    await page.getByLabel('First name').fill(account.firstName);
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign up' })).toBeEnabled();
  });
});

test.describe('sign-out', () => {
  test('ends the session from the user menu', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await chooseOnboardingCurrency(page, ACCOUNT_CURRENCY);
    await skipOnboardingCategories(page);

    await signOut(page, account);
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/sign-in/);
  });
});
