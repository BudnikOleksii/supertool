import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

const PERIOD_START = 0;
const PERIOD_LENGTH = 7;

export const LIST_PATH = '/transactions/recurring';

export const LIST_URL_WITHOUT_QUERY = /\/transactions\/recurring$/;

export const CATEGORY_NAME = 'Housing';

export const getRowList = (page: Page): Locator => page.getByRole('main').getByRole('listitem');

export const createCategory = async (page: Page): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(CATEGORY_NAME);
  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

export const openNewForm = async (page: Page): Promise<string> => {
  await page.goto(LIST_PATH);
  await page.getByRole('link', { name: 'Add recurring transaction' }).click();
  const startDate = page.getByLabel('Start date');
  await expect(startDate).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);

  return startDate.inputValue();
};

export const fillPayment = async (page: Page, amount: string): Promise<void> => {
  await page.getByLabel('Amount').fill(amount);
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: CATEGORY_NAME }).click();
};

const saveNewRule = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Add recurring transaction' }).click();
  await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
};

export const addRuleOfToday = async (page: Page, amount: string): Promise<string> => {
  const today = await openNewForm(page);
  await fillPayment(page, amount);
  await saveNewRule(page);

  return today;
};

export const createRuleOfToday = async (page: Page, amount: string): Promise<string> => {
  await createCategory(page);

  return addRuleOfToday(page, amount);
};

export const openTransactionsOf = async (page: Page, date: string): Promise<void> => {
  await page.goto(`/transactions?period=${date.slice(PERIOD_START, PERIOD_LENGTH)}`);
};
