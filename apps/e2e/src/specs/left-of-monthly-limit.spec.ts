import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Account } from '../support/account';

import { accountTest as test } from '../support/account-test';
import { createCategory } from '../support/categories';
import {
  checkHasSideOverflow,
  checkIsInside,
  checkIsTextInsideContentBox,
  getBox,
} from '../support/element-box';
import { saveDefaultCurrency, waitForSavedFirstName } from '../support/profile-form';

const NARROW_PHONE_VIEWPORT = { width: 360, height: 740 };
const LARGEST_AMOUNT = '999999999999.99';
const MAIN_CATEGORY = 'Pets';
const SUBCATEGORY = 'Vet';
const LIMIT_LABEL = 'Monthly limit';
const LIMIT_TEXT = /left of|over the limit|Limit set/;
const DATE_START = 0;
const DATE_LENGTH = 'YYYY-MM-DD'.length;
const TOP_LEVEL_CATEGORY_COUNT = 3;
const ONE_LINE = 1;
const NONE = 0;

const WIDE_VIEW_BY_LANGUAGE = {
  English: {
    path: '/transactions/by-category',
    title: 'By category',
    totalLabel: 'Category total',
    foodLink: 'View Food transactions',
    travelLink: 'View Travel transactions',
    foodTotal: 'UAH 1,999,999,999,999.98',
    foodText: 'UAH 999,999,999,999.99 over the limit of UAH 999,999,999,999.99',
    travelText: 'UAH 999,999,999,999.99 left of UAH 999,999,999,999.99',
    limitText: LIMIT_TEXT,
  },
  Ukrainian: {
    path: '/uk/transactions/by-category',
    title: 'За категоріями',
    totalLabel: 'Разом за категорією',
    foodLink: 'Переглянути транзакції категорії Food',
    travelLink: 'Переглянути транзакції категорії Travel',
    foodTotal: '1 999 999 999 999,98 ₴',
    foodText: 'Понад ліміт на 999 999 999 999,99 ₴ (ліміт 999 999 999 999,99 ₴)',
    travelText: 'Залишилось 999 999 999 999,99 ₴ з 999 999 999 999,99 ₴',
    limitText: /Залишилось|Понад ліміт|Ліміт встановлено/,
  },
};

const getToday = (): string => new Date().toISOString().slice(DATE_START, DATE_LENGTH);

const getRow = (page: Page, category: string): Locator =>
  page.locator('[data-slot="accordion-item"]').filter({ hasText: category });

const getMenu = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Primary navigation' });

const openFromMenu = async (page: Page, name: string): Promise<void> => {
  await getMenu(page).getByRole('link', { name, exact: true }).click();
};

const openFromTransactionsMenu = async (page: Page, name: string): Promise<void> => {
  const group = getMenu(page).getByRole('button', { name: 'Transactions' });

  if ((await group.getAttribute('aria-expanded')) !== 'true') {
    await group.click();
  }

  await openFromMenu(page, name);
};

const openView = async (page: Page): Promise<void> => {
  await openFromTransactionsMenu(page, 'By category');
  await expect(page.getByRole('heading', { level: 1, name: 'By category' })).toBeVisible();
};

const createCategoryWithLimit = async (page: Page, name: string, limit: string): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel(LIMIT_LABEL).fill(limit);
  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const changeLimit = async (
  page: Page,
  category: string,
  { current, next }: { current: string; next: string },
): Promise<void> => {
  await openFromMenu(page, 'Categories');
  await getRow(page, category).getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel(LIMIT_LABEL)).toHaveValue(current);
  await expect(page.getByLabel('Name')).toHaveValue(category);
  await page.getByLabel(LIMIT_LABEL).fill(next);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const addExpenseOfToday = async (page: Page, amount: string): Promise<void> => {
  await openFromTransactionsMenu(page, 'By date');
  await page.getByRole('link', { name: 'Add transaction' }).first().click();
  await page.getByLabel('Amount').fill(amount);
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page
    .getByRole('listbox', { name: 'Category' })
    .getByRole('option', { name: MAIN_CATEGORY })
    .click();
  await page.getByLabel('Date').fill(getToday());
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page).toHaveURL(/\/transactions\?/);
};

const changeDefaultCurrency = async (
  page: Page,
  account: Account,
  currency: { current: string; next: string },
): Promise<void> => {
  await openFromMenu(page, 'Settings');
  await waitForSavedFirstName(page, account);
  await saveDefaultCurrency(page, currency);
};

const importLargestExpenses = async (page: Page): Promise<void> => {
  const [year, month, day] = getToday().split('-');
  const rowList = ['Market', 'Bakery'].map((subcategory) => ({
    Date: `${month}/${day}/${year} 09:00:00`,
    Category: 'Food',
    Subcategory: subcategory,
    Type: 'Expense',
    Amount: LARGEST_AMOUNT,
    Currency: 'UAH',
  }));

  await page.goto('/transactions/import');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'largest-expenses.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rowList)),
  });
  await page.getByRole('button', { name: 'Preview import' }).click();
  await page.getByRole('button', { name: 'Import 2 transactions' }).click();
  await expect(page.getByText('Transactions imported: 2')).toBeVisible();
};

const expectInsideRow = async (text: Locator, row: Locator, link: Locator): Promise<void> => {
  await expect(text).toBeVisible();
  expect(await checkIsInside(text, row)).toBe(true);
  expect(await checkHasSideOverflow(text)).toBe(false);
  expect(await checkIsTextInsideContentBox(text, row)).toBe(true);

  const [textBox, linkBox] = await Promise.all([getBox(text), getBox(link)]);
  expect(textBox.x + textBox.width).toBeLessThanOrEqual(linkBox.x);
};

test.describe('what is left of a monthly limit', () => {
  test('follows the expenses of the current month only', async ({ page }) => {
    await createCategoryWithLimit(page, MAIN_CATEGORY, '5000');
    const row = getRow(page, MAIN_CATEGORY);

    await addExpenseOfToday(page, '3800');
    await openView(page);
    await expect(row.getByText(LIMIT_TEXT)).toHaveText('UAH 1,200.00 left of UAH 5,000.00');

    await addExpenseOfToday(page, '1500');
    await openView(page);
    await expect(row.getByText(LIMIT_TEXT)).toHaveText('UAH 300.00 over the limit of UAH 5,000.00');

    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page).toHaveURL(/period=/);
    await expect(row).toContainText('No transactions');
    await expect(row.getByText(LIMIT_TEXT)).toHaveCount(NONE);
  });

  test('follows the limit and the default currency without a reload', async ({ page, account }) => {
    await createCategoryWithLimit(page, MAIN_CATEGORY, '5000');
    const limitText = getRow(page, MAIN_CATEGORY).getByText(LIMIT_TEXT);
    await openView(page);
    await expect(limitText).toHaveText('UAH 5,000.00 left of UAH 5,000.00');

    await changeLimit(page, MAIN_CATEGORY, { current: '5000.00', next: '700' });
    await openView(page);
    await expect(limitText).toHaveText('UAH 700.00 left of UAH 700.00');

    await changeDefaultCurrency(page, account, { current: 'UAH', next: 'USD' });
    await openView(page);
    await expect(limitText).toHaveText('Limit set in UAH');

    await changeDefaultCurrency(page, account, { current: 'USD', next: 'UAH' });
    await openView(page);
    await expect(limitText).toHaveText('UAH 700.00 left of UAH 700.00');
  });

  test('is read together with the name of the category', async ({ page }) => {
    await createCategoryWithLimit(page, MAIN_CATEGORY, '5000');
    await createCategory(page, SUBCATEGORY, MAIN_CATEGORY);
    await openView(page);

    await expect(page.getByRole('button', { name: /^Pets/ })).toHaveAccessibleName(
      /^Pets Expense .* UAH\s5,000\.00 left of UAH\s5,000\.00$/,
    );
  });

  for (const [language, view] of Object.entries(WIDE_VIEW_BY_LANGUAGE)) {
    test(`stays inside its row on a narrow phone in ${language}`, async ({ page }) => {
      await importLargestExpenses(page);
      await changeLimit(page, 'Food', { current: '', next: LARGEST_AMOUNT });
      await createCategoryWithLimit(page, 'Travel', LARGEST_AMOUNT);
      await createCategory(page, 'Home');
      await page.setViewportSize(NARROW_PHONE_VIEWPORT);
      await page.goto(view.path);
      await expect(page.getByRole('heading', { level: 1, name: view.title })).toBeVisible();

      const food = getRow(page, 'Food');
      const travel = getRow(page, 'Travel');
      await expect(food.getByText(view.foodTotal, { exact: true })).toBeVisible();
      await expectInsideRow(
        food.getByText(view.foodText, { exact: true }),
        food,
        page.getByRole('link', { name: view.foodLink }),
      );
      await expectInsideRow(
        travel.getByText(view.travelText, { exact: true }),
        travel,
        page.getByRole('link', { name: view.travelLink }),
      );
      await expect(getRow(page, 'Home').getByText(view.limitText)).toHaveCount(NONE);
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

      const totalEndList = await page
        .getByLabel(view.totalLabel)
        .evaluateAll((elementList) =>
          elementList.map((element) => Math.round(element.getBoundingClientRect().right)),
        );
      expect(totalEndList).toHaveLength(TOP_LEVEL_CATEGORY_COUNT);
      expect([...new Set(totalEndList)]).toHaveLength(ONE_LINE);
    });
  }
});
