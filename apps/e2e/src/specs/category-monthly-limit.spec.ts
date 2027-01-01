import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from '../support/account';

import { accountTest as test } from '../support/account-test';
import { chooseParent, createCategory } from '../support/categories';
import { openProfileForm } from '../support/profile-form';
import { clickWithPressTime, getFieldMessageList } from '../support/save-click';

const LIMIT_LABEL = 'Monthly limit';
const MAIN_CATEGORY = 'Pets';
const OTHER_CATEGORY = 'Home';
const CREATE_BUTTON = 'Create category';
const SAVE_BUTTON = 'Save changes';
const REMOVED_WARNING = /The monthly limit of this category will be removed/;
const CURRENCY_CHANGED_TEXT =
  'Your default currency has changed. Reload the page and set the limit again.';

const getHelpText = (currency: string): string =>
  `Only expenses in ${currency} count towards this limit.`;

const createCategoryWithLimit = async (page: Page, limit: string): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(MAIN_CATEGORY);
  await page.getByLabel(LIMIT_LABEL).fill(limit);
  await page.getByRole('button', { name: CREATE_BUTTON }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const openCategory = async (page: Page, name: string): Promise<void> => {
  await page.goto('/categories');
  await page
    .locator('[data-slot="accordion-item"]')
    .filter({ hasText: name })
    .getByRole('link', { name: 'Edit' })
    .click();
  await expect(page.getByLabel('Name')).toHaveValue(name);
};

const save = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: SAVE_BUTTON }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const changeDefaultCurrency = async (
  page: Page,
  account: Account,
  currency: string,
): Promise<void> => {
  const settingsPage = await page.context().newPage();
  await openProfileForm(settingsPage, account);
  await settingsPage.getByRole('combobox', { name: 'UAH' }).click();
  await settingsPage.getByRole('searchbox', { name: 'Search currencies' }).fill(currency);
  await settingsPage.getByRole('option', { name: currency, exact: true }).click();
  await settingsPage.getByRole('button', { name: SAVE_BUTTON }).click();
  await expect(settingsPage.getByText('Your profile has been updated.')).toBeVisible();
  await settingsPage.close();
};

test.describe('monthly limit of a category', () => {
  test('is created, changed and removed in the form', async ({ page }) => {
    await createCategoryWithLimit(page, '5000');

    await openCategory(page, MAIN_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('5000.00');
    await expect(page.getByText(getHelpText('UAH'))).toBeVisible();
    await page.getByLabel(LIMIT_LABEL).fill('6000,5');
    await save(page);

    await openCategory(page, MAIN_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('6000.50');
    await page.getByLabel(LIMIT_LABEL).fill('');
    await save(page);

    await openCategory(page, MAIN_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('');
  });

  test('goes with a parent, and one save sets it on the way back', async ({ page }) => {
    await createCategory(page, OTHER_CATEGORY);
    await createCategoryWithLimit(page, '5000');
    await openCategory(page, MAIN_CATEGORY);
    await chooseParent(page, OTHER_CATEGORY);
    await expect(page.getByText(REMOVED_WARNING)).toBeVisible();
    await expect(page.getByLabel(LIMIT_LABEL)).toBeHidden();
    const categoryUrl = page.url();
    await save(page);

    await page.goto(categoryUrl);
    await expect(page.getByLabel('Name')).toHaveValue(MAIN_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toBeHidden();
    await page.getByRole('combobox', { name: OTHER_CATEGORY }).click();
    await page.getByRole('option', { name: OTHER_CATEGORY }).click();
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('');
    await page.getByLabel(LIMIT_LABEL).fill('700');
    await save(page);

    await page.goto(categoryUrl);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('700.00');
    await expect(page.getByRole('combobox', { name: 'Select a parent category' })).toBeVisible();
  });

  test('keeps its currency after the default one has changed', async ({ page, account }) => {
    await createCategoryWithLimit(page, '5000');
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill(OTHER_CATEGORY);
    await page.getByLabel(LIMIT_LABEL).fill('300');
    await changeDefaultCurrency(page, account, 'USD');

    await page.getByRole('button', { name: CREATE_BUTTON }).click();
    await expect(page.getByText(CURRENCY_CHANGED_TEXT)).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue(OTHER_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('300');

    await page.reload();
    await expect(page.getByText(getHelpText('USD'))).toBeVisible();

    await openCategory(page, MAIN_CATEGORY);
    const categoryUrl = page.url();
    await expect(page.getByText(getHelpText('UAH'))).toBeVisible();
    await page.getByLabel('Name').fill('Animals');
    await save(page);
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      /^Animals/,
    ]);

    await page.goto(categoryUrl);
    await expect(page.getByLabel('Name')).toHaveValue('Animals');
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('5000.00');
    await expect(page.getByText(getHelpText('UAH'))).toBeVisible();
  });

  test('is checked before the save, and one press saves the corrected amount', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill(MAIN_CATEGORY);
    await page.getByLabel(LIMIT_LABEL).fill('1.234');
    await clickWithPressTime(page, CREATE_BUTTON);
    await expect(getFieldMessageList(page)).toHaveText([/^Enter an amount above 0/]);
    await expect(page).toHaveURL(/\/categories\/new$/);

    await page.getByLabel(LIMIT_LABEL).fill('1.23');
    await clickWithPressTime(page, CREATE_BUTTON);
    await expect(page).toHaveURL(/\/categories$/);

    await openCategory(page, MAIN_CATEGORY);
    await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue('1.23');
  });
});
