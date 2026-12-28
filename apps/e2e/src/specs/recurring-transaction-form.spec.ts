import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest } from '../support/account-test';
import { checkHasSideOverflow } from '../support/element-box';

const LIST_PATH = '/transactions/recurring';
const UNKNOWN_RULE_ID = '00000000-0000-4000-8000-000000000000';
const CATEGORY_NAME = 'Housing';
const ONE_ROW = 1;
const PERIOD_START = 0;
const PERIOD_LENGTH = 7;
const PRESS_TIME_MS = 80;
const PAST_DATE = '2020-01-01';
const FUTURE_DATE = '2099-01-01';
const VIEWPORT_BY_DEVICE = { desktop: DESKTOP_VIEWPORT, phone: PHONE_VIEWPORT };
const LIST_URL_WITHOUT_QUERY = /\/transactions\/recurring$/;
const ACTIVE_LIST_URL = /\/transactions\/recurring\?status=active$/;

const FORM_TEXT_BY_PREFIX = {
  '': { add: 'Add recurring transaction', edit: 'Edit', save: 'Save changes' },
  '/uk': {
    add: 'Додати регулярну транзакцію',
    edit: 'Редагувати',
    save: 'Зберегти зміни',
  },
};

const getRowList = (page: Page): Locator => page.getByRole('main').getByRole('listitem');

const createCategory = async (page: Page): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(CATEGORY_NAME);
  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const openNewForm = async (page: Page): Promise<string> => {
  await page.goto(LIST_PATH);
  await page.getByRole('link', { name: 'Add recurring transaction' }).click();
  const startDate = page.getByLabel('Start date');
  await expect(startDate).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);

  return startDate.inputValue();
};

const fillPayment = async (page: Page, amount: string): Promise<void> => {
  await page.getByLabel('Amount').fill(amount);
  await page.getByRole('button', { name: 'Category' }).click();
  await page.getByRole('option', { name: CATEGORY_NAME }).click();
};

const pressAddButton = async (page: Page): Promise<void> => {
  await page
    .getByRole('button', { name: 'Add recurring transaction' })
    .click({ delay: PRESS_TIME_MS });
};

const saveNewRule = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Add recurring transaction' }).click();
  await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
};

const createRuleOfToday = async (page: Page, amount: string): Promise<string> => {
  await createCategory(page);
  const today = await openNewForm(page);
  await fillPayment(page, amount);
  await saveNewRule(page);

  return today;
};

const openTransactionsOf = async (page: Page, date: string): Promise<void> => {
  await page.goto(`/transactions?period=${date.slice(PERIOD_START, PERIOD_LENGTH)}`);
};

accountTest.describe('recurring transactions: the form', () => {
  accountTest('creates a rule that starts today and then edits it', async ({ page }) => {
    const today = await createRuleOfToday(page, '1500.00');
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');
    await expect(getRowList(page)).toContainText('monthly');

    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');

    await page.goto(LIST_PATH);
    await getRowList(page).getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('1500.00');
    await expect(page.getByLabel('Start date')).toHaveValue(today);
    await expect(page.getByLabel('Repeat every')).toHaveValue('1');
    await expect(page.getByRole('button', { name: 'Category' })).toContainText(CATEGORY_NAME);
    await page.getByLabel('Amount').fill('1750.50');
    await page.getByLabel('Repeat every').fill('2');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toContainText('UAH 1,750.50');
    await expect(getRowList(page)).toContainText('every 2 months');

    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');
  });

  accountTest('starts as a monthly expense from today without an end', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);

    await expect(page.getByRole('button', { name: 'Expense' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('combobox', { name: 'UAH' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Interval' })).toContainText('Month');
    await expect(page.getByLabel('Repeat every')).toHaveValue('1');
    await expect(page.getByLabel('End date')).toHaveValue('');
    await expect(
      page.getByText('A start date in the past creates no transactions for past dates.'),
    ).toBeVisible();
  });

  accountTest(
    'keeps the filter after "Cancel" and after an edit that hides the rule',
    async ({ page }) => {
      const today = await createRuleOfToday(page, '20.00');
      await page.goto(`${LIST_PATH}?status=active`);
      await getRowList(page).getByRole('link', { name: 'Edit' }).click();
      await page.getByRole('link', { name: 'Cancel' }).click();
      await expect(page).toHaveURL(ACTIVE_LIST_URL);

      await getRowList(page).getByRole('link', { name: 'Edit' }).click();
      await expect(page.getByLabel('Amount')).toHaveValue('20.00');
      await page.getByLabel('End date').fill(today);
      await page.getByRole('button', { name: 'Save changes' }).click();

      await expect(page).toHaveURL(ACTIVE_LIST_URL);
      await expect(page.getByText('No recurring transaction has this status')).toBeVisible();
    },
  );

  accountTest('does not take an end date typed only in part for no end', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').pressSequentially('12');
    await pressAddButton(page);

    await expect(page.getByText('Enter a valid date.')).toBeVisible();
    await expect(page).toHaveURL(/\/transactions\/recurring\/new/);
    await page.goto(LIST_PATH);
    await expect(page.getByText('No recurring transactions yet')).toBeVisible();
  });

  accountTest('saves with the first click after the end date is corrected', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').fill(PAST_DATE);
    await pressAddButton(page);
    await expect(page.getByText('The end date can’t be before the start date.')).toBeVisible();
    await page.getByLabel('End date').fill(FUTURE_DATE);

    await pressAddButton(page);

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
  });

  accountTest('saves with the first click after the end date was left wrong', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').fill(PAST_DATE);
    await page.getByLabel('Note').focus();
    await page.getByLabel('End date').fill(FUTURE_DATE);

    await pressAddButton(page);

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
  });

  for (const [device, viewport] of Object.entries(VIEWPORT_BY_DEVICE)) {
    accountTest(
      `shows every message after the first click from the end date on a ${device}`,
      async ({ page }) => {
        await page.setViewportSize(viewport);
        await createCategory(page);
        await openNewForm(page);
        await page.getByLabel('End date').fill(PAST_DATE);

        await pressAddButton(page);

        await expect(page.getByText('Choose a category.')).toBeVisible();
        await expect(page.getByText('Enter a positive amount')).toBeVisible();
        await expect(page.getByText('The end date can’t be before the start date.')).toBeVisible();
      },
    );
  }

  accountTest('says why a rule without a date left is not saved', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('Start date').fill('2024-01-01');
    await page.getByLabel('End date').fill('2024-02-01');
    await page.getByRole('button', { name: 'Add recurring transaction' }).click();

    await expect(
      page.getByText('This recurring transaction has no date from today on.'),
    ).toBeVisible();
    await expect(page.getByLabel('Amount')).toHaveValue('20.00');
  });
});

test.describe('recurring transactions: the pages of the form', () => {
  test('says that an unknown rule does not exist', async ({ page }) => {
    await page.goto(`${LIST_PATH}/${UNKNOWN_RULE_ID}/edit?status=paused`);

    await expect(page.getByText('This recurring transaction does not exist.')).toBeVisible();
    await page.getByRole('link', { name: 'Back to recurring transactions' }).click();
    await expect(page).toHaveURL(/\/transactions\/recurring\?status=paused$/);
  });

  for (const [prefix, text] of Object.entries(FORM_TEXT_BY_PREFIX)) {
    test(`fit a phone on ${prefix}${LIST_PATH}`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto(`${prefix}${LIST_PATH}/new`);
      await expect(page.getByRole('button', { name: text.add })).toBeVisible();
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

      await page.goto(`${prefix}${LIST_PATH}`);
      await getRowList(page).first().getByRole('link', { name: text.edit }).click();
      await expect(page.getByRole('button', { name: text.save })).toBeVisible();
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    });
  }
});
