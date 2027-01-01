import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TransactionDraft } from '../support/fill-expense';

import { accountTest as test } from '../support/account-test';
import { fillExpense } from '../support/fill-expense';
import { buildIncomeRow, importRows } from '../support/import-rows';
import { failToSave, loseConnection, restoreConnection } from '../support/lost-connection';
import { pressTabUntilFocused } from '../support/press-tab-until-focused';
import {
  importSampleTransactions,
  openSampleTransactionList,
  SAMPLE_PERIOD,
  SAMPLE_PERIOD_LABEL,
} from '../support/sample-transactions';
import { clickWithPressTime, getFieldMessageList } from '../support/save-click';

const ADD_ANOTHER = 'Save and add another';
const ADD = 'Add transaction';
const DONE = 'Done';
const LATER_PERIOD = '2024-06';
const JANUARY_PERIOD = '2024-01';
const ROWS_OVER_ONE_PAGE = 51;
const FIRST_ROW = 1;
const NONE = 0;
const ONCE = 1;

const MARCH_DRAFT = {
  amount: '64.00',
  category: 'Groceries',
  subcategory: 'Market',
  date: '2024-03-08',
  note: 'Honey',
} satisfies TransactionDraft;
const JANUARY_DRAFT = { ...MARCH_DRAFT, amount: '31.00', date: '2024-01-05', note: 'Bread' };
const THIRD_DRAFT = { ...MARCH_DRAFT, amount: '99.00', note: 'typed note' };

const getMain = (page: Page): Locator => page.getByRole('main');

const getRow = (page: Page, text: string): Locator =>
  getMain(page).getByRole('listitem').filter({ hasText: text });

const getDoneButton = (page: Page): Locator => page.getByRole('button', { name: DONE });

const openForm = async (page: Page): Promise<void> => {
  await getMain(page).getByRole('link', { name: ADD }).first().click();
  await expect(page.getByRole('button', { name: ADD_ANOTHER })).toBeVisible();
};

const saveAndStay = async (page: Page, draft: TransactionDraft): Promise<void> => {
  await fillExpense(page, draft);
  await clickWithPressTime(page, ADD_ANOTHER);
  await expect(getMain(page).getByRole('status')).toContainText(`Saved: UAH ${draft.amount}, `);
};

const getListQuery = (page: Page): Record<string, string> =>
  Object.fromEntries(new URL(page.url()).searchParams);

const expectList = async (page: Page, period: string): Promise<void> => {
  await expect(page).toHaveURL(new RegExp(`/transactions\\?(?:.*&)?period=${period}`));
};

const openFormFromMarchExpenses = async (page: Page): Promise<void> => {
  await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=expense`);
  await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
  await openForm(page);
};

test.describe('"Done" after "Save and add another"', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('opens the month of two saved transactions with the filter, with one click', async ({
    page,
  }) => {
    await page.goto(`/transactions?period=${LATER_PERIOD}&type=expense`);
    await expect(page.getByText('June 2024')).toBeVisible();
    await openForm(page);
    await saveAndStay(page, MARCH_DRAFT);
    await saveAndStay(page, { ...MARCH_DRAFT, amount: '65.00' });
    await expect(page.getByLabel('Amount')).toHaveValue('');
    await expect(page.getByLabel('Amount')).toBeFocused();

    await getDoneButton(page).hover();
    await page.mouse.down();
    await expect(page.getByLabel('Amount')).toBeFocused();
    await expect(getFieldMessageList(page)).toHaveCount(NONE);
    await page.mouse.up();

    await expectList(page, SAMPLE_PERIOD);
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 65.00')).toHaveCount(ONCE);
    expect(getListQuery(page)).toMatchObject({ period: SAMPLE_PERIOD, type: 'expense' });
  });

  test('opens the month saved last from the dashboard, and drops the next values', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await openForm(page);
    await saveAndStay(page, MARCH_DRAFT);
    await saveAndStay(page, JANUARY_DRAFT);
    await page.getByLabel('Amount').fill(THIRD_DRAFT.amount);
    await page.getByLabel('Note').fill(THIRD_DRAFT.note);

    await clickWithPressTime(page, DONE);

    await expectList(page, JANUARY_PERIOD);
    await expect(getMain(page).getByRole('listitem')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 31.00')).toHaveCount(ONCE);
    const query = getListQuery(page);
    for (const filter of ['type', 'categoryId', 'search']) {
      expect(query).not.toHaveProperty(filter);
    }
  });

  test('leads to the saved transaction after a later save that failed', async ({ page }) => {
    await openSampleTransactionList(page);
    await openForm(page);
    await saveAndStay(page, MARCH_DRAFT);
    await fillExpense(page, { ...JANUARY_DRAFT, amount: '65.00' });
    await loseConnection(page);
    await failToSave(page, ADD_ANOTHER);
    await expect(getDoneButton(page)).toBeVisible();

    await restoreConnection(page);
    await clickWithPressTime(page, DONE);

    await expectList(page, SAMPLE_PERIOD);
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 65.00')).toHaveCount(NONE);
  });

  test('opens the first page of the month when its own request is lost', async ({ page }) => {
    await page.goto(`/transactions?period=${LATER_PERIOD}&type=expense`);
    await openForm(page);
    await saveAndStay(page, MARCH_DRAFT);

    await loseConnection(page);
    const failedRequest = page.waitForEvent('requestfailed');
    await clickWithPressTime(page, DONE);
    await failedRequest;

    await expectList(page, SAMPLE_PERIOD);
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    expect(getListQuery(page)).toMatchObject({ period: SAMPLE_PERIOD, type: 'expense' });
    expect(getListQuery(page)).not.toHaveProperty('page');
  });

  test('opens the month of a copy that was deleted in the meantime', async ({ page, context }) => {
    await openSampleTransactionList(page);
    await getRow(page, 'UAH 45.25').getByRole('link', { name: 'Duplicate' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await page.getByLabel('Amount').fill('46.00');
    await page.getByLabel('Date').fill(MARCH_DRAFT.date);
    await clickWithPressTime(page, ADD_ANOTHER);
    await expect(getMain(page).getByRole('status')).toContainText('Saved: UAH 46.00, ');

    const otherPage = await context.newPage();
    await openSampleTransactionList(otherPage);
    await getRow(otherPage, 'UAH 46.00').getByRole('button', { name: 'Delete' }).click();
    await otherPage.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(otherPage.getByRole('alertdialog')).toHaveCount(NONE);
    await expect(getRow(otherPage, 'UAH 46.00')).toHaveCount(NONE);
    await otherPage.close();

    await clickWithPressTime(page, DONE);

    await expectList(page, SAMPLE_PERIOD);
    await expect(getRow(page, 'UAH 45.25')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 46.00')).toHaveCount(NONE);
    expect(getListQuery(page)).not.toHaveProperty('page');
  });

  test('stays in all months', async ({ page }) => {
    await openSampleTransactionList(page);
    const allMonthsSwitch = page.getByRole('button', { name: 'All months', exact: true });
    await allMonthsSwitch.click();
    await expect(page).toHaveURL(/allMonths=true/);
    await openForm(page);
    await saveAndStay(page, JANUARY_DRAFT);

    await clickWithPressTime(page, DONE);

    await expectList(page, SAMPLE_PERIOD);
    await expect(allMonthsSwitch).toHaveAttribute('aria-pressed', 'true');
    await expect(getRow(page, 'UAH 31.00')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 45.25')).toHaveCount(ONCE);
  });

  for (const key of ['Enter', 'Space']) {
    test(`works with the keyboard alone: ${key}`, async ({ page }) => {
      await openFormFromMarchExpenses(page);
      await fillExpense(page, MARCH_DRAFT);
      await page.getByRole('button', { name: ADD_ANOTHER }).press('Enter');
      await expect(getMain(page).getByRole('status')).toContainText('Saved: UAH 64.00, ');
      await expect(page.getByLabel('Amount')).toBeFocused();

      await pressTabUntilFocused(page, getDoneButton(page));
      await page.keyboard.press(key);

      await expectList(page, SAMPLE_PERIOD);
      await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    });
  }

  test('opens the second page when the saved transaction stands there', async ({ page }) => {
    await importRows(
      page,
      Array.from({ length: ROWS_OVER_ONE_PAGE }, (_row, index) =>
        buildIncomeRow('03/20/2024', `${index + FIRST_ROW}.00`),
      ),
    );
    await openSampleTransactionList(page);
    await openForm(page);
    await saveAndStay(page, { ...MARCH_DRAFT, amount: '640.00' });

    await clickWithPressTime(page, DONE);

    await expect(page).toHaveURL(/[?&]page=2(?:&|$)/);
    await expectList(page, SAMPLE_PERIOD);
    await expect(getRow(page, 'UAH 640.00')).toHaveCount(ONCE);
  });
});
