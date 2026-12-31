import { expect, test } from '@playwright/test';

import { HEALTH_AND_FOOD_URL, WEB_URL } from '../constants/environment';
import {
  ACCOUNT_CURRENCY,
  chooseOnboardingCurrency,
  prepareAccount,
  signIn,
  signOut,
  signUp,
  skipOnboardingCategories,
} from '../support/account';

const DIARY_URL = `${HEALTH_AND_FOOD_URL}/diary`;

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('two tools with one session', () => {
  test('leads from one tool to the other and back, and signs out of both', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await chooseOnboardingCurrency(page, ACCOUNT_CURRENCY);
    await skipOnboardingCategories(page);
    await page.context().clearCookies();
    await signIn(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/dashboard`);

    await page.getByRole('link', { name: 'Health and Food' }).click();

    await expect(page).toHaveURL(DIARY_URL);
    await expect(page).toHaveTitle('Diary — Health and Food');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['Diary']);
    await expect(page.locator('[aria-current="true"]')).toHaveText(['Health and Food']);
    await expect(page.locator('[aria-current="page"]')).toHaveText(['Diary']);

    await page.getByRole('link', { name: 'Money Tracker' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/dashboard`);
    await expect(page.locator('[aria-current="true"]')).toHaveText(['Money Tracker']);

    await page.getByRole('link', { name: 'Health and Food' }).click();
    await expect(page).toHaveURL(DIARY_URL);
    await signOut(page, account);
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await page.goto(DIARY_URL);
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);
  });

  test('opens the diary after a sign-up, before the onboarding of Money Tracker', async ({
    page,
  }) => {
    const account = prepareAccount();

    await page.goto(`${HEALTH_AND_FOOD_URL}/sign-up`);
    await page.getByLabel('First name').fill(account.firstName);
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page).toHaveURL(DIARY_URL);
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
    await page.getByRole('button', { name: account.firstName }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Settings', 'Sign out']);
    await page.keyboard.press('Escape');

    await page.getByRole('link', { name: 'Money Tracker' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
  });

  test('keeps the language of the page on the way to the other tool', async ({ page }) => {
    await page.goto('/uk/sign-in');
    await page.getByRole('link', { name: "Здоров'я та харчування" }).click();

    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/uk/sign-in`);
    await expect(page).toHaveTitle("Вхід — Здоров'я та харчування");
  });

  test('keeps English on the way when another tab was in Ukrainian', async ({ page, context }) => {
    await page.goto('/sign-in');

    const otherTab = await context.newPage();
    await otherTab.goto('/uk/sign-in');
    await expect(otherTab).toHaveTitle(/^Вхід/u);

    await page.getByRole('link', { name: 'Health and Food' }).click();

    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);
    await expect(page).toHaveTitle('Sign in — Health and Food');
  });

  test('opens the diary after a sign-in in Health and Food', async ({ page }) => {
    const account = prepareAccount();

    await signUp(page, account);
    await page.context().clearCookies();
    await page.goto(HEALTH_AND_FOOD_URL);
    await expect(page).toHaveURL(`${HEALTH_AND_FOOD_URL}/sign-in`);
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(DIARY_URL);
  });
});
