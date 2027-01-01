import type { Locator, Page, Request } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FormField } from '../support/form-field';

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from '../constants/viewport';
import { ACCOUNT_CURRENCY } from '../support/account';
import { accountTest as test } from '../support/account-test';
import { createCategory } from '../support/categories';
import {
  checkHasSideOverflow,
  checkIsInside,
  checkIsOverlapping,
  getBox,
} from '../support/element-box';
import { exportAs, readDownload } from '../support/export-file';
import { forceTheme } from '../support/force-theme';
import {
  ERROR_COLOR_BY_THEME,
  expectFieldSize,
  expectMessageUnderField,
  getFormField,
} from '../support/form-field';
import {
  chooseLongCategory,
  createLongCategory,
  expectListUnderField,
  expectWholeNameInField,
  expectWholeNameInForm,
  LONG_CATEGORY_BY_KIND,
} from '../support/long-category';
import {
  CONNECTION_LOST_TEXT,
  failToSave,
  loseConnection,
  restoreConnection,
} from '../support/lost-connection';
import { pressTabUntilFocused } from '../support/press-tab-until-focused';
import {
  importSampleTransactions,
  openSampleTransactionList,
  SAMPLE_AMOUNT_LIST_BY_AMOUNT_ASCENDING,
  SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING,
  SAMPLE_INCOME_AMOUNT_LIST,
  SAMPLE_PERIOD,
  SAMPLE_PERIOD_LABEL,
  SAMPLE_TRANSPORT_AMOUNT_LIST,
} from '../support/sample-transactions';
import { clickWithPressTime, countSaves, getFieldMessageList } from '../support/save-click';
import { expectSmallSpaces, expectSmallSpaceBetweenChildren } from '../support/small-space';

const TWO_SUBCATEGORIES_FILE = {
  name: 'two-subcategories.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify(
      ['Market', 'Bakery'].map((subcategory) => ({
        Date: '03/01/2024 09:00:00',
        Category: 'Food',
        Subcategory: subcategory,
        Type: 'Expense',
        Amount: '10.25',
        Currency: 'UAH',
      })),
    ),
  ),
};

const VIEWPORT_BY_NAME = { desktop: DESKTOP_VIEWPORT, phone: PHONE_VIEWPORT };
const SAMPLE_TOP_LEVEL_CATEGORY_COUNT = 4;
const ONE_LINE = 1;
const YEAR_STEP = 1;
const LAST_YEAR = new Date().getFullYear() + YEAR_STEP;
const PERIOD_OUT_OF_BOUNDS_LIST = ['1999-12', `${LAST_YEAR + YEAR_STEP}-01`];
const AMOUNT_PATTERN = /^UAH\s[\d,.]+$/;
const PAGE_SIZE = 50;
const ONE_ROW = 1;
const UNKNOWN_TRANSACTION_ID = '00000000-0000-4000-8000-000000000000';
const DELETED_CATEGORY_ID = '00000000-0000-4000-8000-000000000001';
const ADDRESS_WITHOUT_CATEGORY = /\/transactions\?period=2024-02(?!.*categoryId)/;
const INCOME_ROWS_OVER_ONE_PAGE = PAGE_SIZE + ONE_ROW - SAMPLE_INCOME_AMOUNT_LIST.length;
const TWO_ROWS = 2;
const NONE = 0;
const WHOLE = 1;
const AMOUNT_ERROR_TEXT = 'Enter a positive amount with up to two decimals.';
const CATEGORY_ERROR_TEXT = 'Choose a category.';
const DATE_ERROR_TEXT = 'Enter a date from January 2000 to December of next year.';
const DATE_OUT_OF_BOUNDS = '2205-03-25';
const PARTIAL_TEXT = 'Deleted 1 transaction. 1 could not be deleted.';
const FIRST_SELECTED_AMOUNT = 'UAH 30.00';
const SECOND_SELECTED_AMOUNT = 'UAH 120.50';

const checkIsPageLoadWithoutCategory = (request: Request): boolean =>
  ADDRESS_WITHOUT_CATEGORY.test(request.url()) &&
  request.headers()['next-router-prefetch'] === undefined;

const getAmountList = (page: Page): Locator =>
  page.getByRole('main').getByRole('listitem').getByText(AMOUNT_PATTERN);

const getRowByAmount = (page: Page, amount: string): Locator =>
  page.getByRole('main').getByRole('listitem').filter({ hasText: amount });

interface TransactionDraft {
  amount: string;
  category: string;
  subcategory: string;
  date: string;
  note: string;
}

const fillExpense = async (page: Page, draft: TransactionDraft): Promise<void> => {
  await page.getByLabel('Amount').fill(draft.amount);
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page
    .getByRole('listbox', { name: 'Category' })
    .getByRole('option', { name: draft.category })
    .click();
  await page
    .getByRole('listbox', { name: draft.category })
    .getByRole('option', { name: draft.subcategory })
    .click();
  await page.getByLabel('Date').fill(draft.date);
  await page.getByLabel('Note').fill(draft.note);
};

const saveExpense = async (page: Page, draft: TransactionDraft): Promise<void> => {
  await fillExpense(page, draft);
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page).toHaveURL(/\/transactions\?/);
};

const addExpense = async (page: Page, draft: TransactionDraft): Promise<void> => {
  await page.goto('/transactions/new');
  await saveExpense(page, draft);
};

const failToDeleteOne = async (page: Page, dialog: Locator): Promise<void> => {
  const confirmButton = dialog.getByRole('button', { name: 'Delete' });
  const failedRequest = page.waitForEvent('requestfailed');

  await confirmButton.press('Enter');
  await failedRequest;

  await expect(dialog.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
  await expect(confirmButton).toBeEnabled();
  await expect(confirmButton).toBeFocused();
};

test.describe('transactions: add, edit, delete', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('requires an amount and a category', async ({ page }) => {
    await page.goto('/transactions/new');
    await page.getByRole('button', { name: 'Add transaction' }).click();

    await expect(page.getByText('Enter a positive amount with up to two decimals.')).toBeVisible();
    await expect(page.getByText('Choose a category.')).toBeVisible();
  });

  test('rejects a date that no list can show', async ({ page }) => {
    await page.goto('/transactions/new');
    await page.getByLabel('Date').fill('2205-03-25');
    await page.getByRole('button', { name: 'Add transaction' }).click();

    await expect(
      page.getByText('Enter a date from January 2000 to December of next year.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/transactions\/new$/);
    await expect(page.getByLabel('Date')).toHaveValue('2205-03-25');
  });

  test('adds a transaction and lands on its month', async ({ page }) => {
    await addExpense(page, {
      amount: '199.99',
      category: 'Transport',
      subcategory: 'Taxi',
      date: '2024-03-25',
      note: 'Airport shuttle',
    });

    await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}`));
    await expect(getAmountList(page)).toHaveText([
      'UAH 199.99',
      ...SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING,
    ]);
    await expect(getRowByAmount(page, 'UAH 199.99')).toContainText('Transport / Taxi');
    await expect(getRowByAmount(page, 'UAH 199.99')).toContainText('Airport shuttle');
  });

  test('edits the amount and note of a transaction', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 45.25').getByRole('link', { name: 'Edit' }).click();

    await expect(page.getByRole('heading', { name: 'Edit transaction' })).toBeVisible();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await page.getByLabel('Amount').fill('47.00');
    await page.getByLabel('Note').fill('Corrected fare');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}`));
    await expect(getRowByAmount(page, 'UAH 47.00')).toContainText('Corrected fare');
    await expect(getRowByAmount(page, 'UAH 45.25')).toBeHidden();
  });

  test('duplicates a transaction into a prefilled form', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 5,000.00').getByRole('link', { name: 'Duplicate' }).click();

    await expect(page.getByRole('heading', { name: 'Add transaction' })).toBeVisible();
    await expect(page.getByLabel('Amount')).toHaveValue('5000.00');
    await expect(page.getByRole('button', { name: 'Income' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('deletes a single transaction after confirmation', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 80.00').getByRole('button', { name: 'Delete' }).click();

    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete transaction?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(getAmountList(page)).toHaveText(
      SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter((amount) => amount !== 'UAH 80.00'),
    );
  });

  test('keeps the page while the connection is lost during a single delete, and then deletes', async ({
    page,
  }) => {
    await openSampleTransactionList(page);
    const address = page.url();
    const deleteButton = getRowByAmount(page, 'UAH 80.00').getByRole('button', { name: 'Delete' });
    const dialog = page.getByRole('alertdialog');

    await loseConnection(page);
    await deleteButton.click();
    await failToDeleteOne(page, dialog);
    expect(page.url()).toBe(address);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);

    await deleteButton.click();
    await failToDeleteOne(page, dialog);
    await restoreConnection(page);
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(getAmountList(page)).toHaveText(
      SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter((amount) => amount !== 'UAH 80.00'),
    );
  });

  test('bulk-deletes the selected transactions', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 30.00').getByRole('checkbox').check();
    await getRowByAmount(page, 'UAH 120.50').getByRole('checkbox').check();

    const actionBar = page.getByRole('region', { name: '2 selected' });
    await actionBar.getByRole('button', { name: 'Delete' }).click();

    const dialog = page.getByRole('alertdialog');
    await expect(
      dialog.getByText('Delete 2 transactions? This action cannot be undone.'),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(getAmountList(page)).toHaveText(
      SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter(
        (amount) => amount !== 'UAH 30.00' && amount !== 'UAH 120.50',
      ),
    );
    await expect(actionBar).toBeHidden();
  });

  test('bulk-deletes every visible transaction with select all', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 30.00').getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Select all' }).click();

    await page
      .getByRole('region', { name: '6 selected' })
      .getByRole('button', { name: 'Delete' })
      .click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No transactions for this month')).toBeVisible();
  });
});

test.describe('transactions: a save without a connection', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('keeps the values of a new transaction, and saves it once', async ({ page }) => {
    await page.goto('/transactions/new');
    await fillExpense(page, {
      amount: '125.50',
      category: 'Transport',
      subcategory: 'Taxi',
      date: '2024-03-25',
      note: 'typed note',
    });

    await loseConnection(page);
    await failToSave(page, 'Add transaction');
    await expect(page.getByLabel('Amount')).toHaveValue('125.50');
    await expect(page.getByRole('combobox', { name: 'Category, Transport / Taxi' })).toBeVisible();
    await expect(page.getByLabel('Date')).toHaveValue('2024-03-25');
    await expect(page.getByLabel('Note')).toHaveValue('typed note');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Add transaction' }).click();
    await expect(page).toHaveURL(/\/transactions\?/);
    await expect(getAmountList(page)).toHaveText([
      'UAH 125.50',
      ...SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING,
    ]);
    await expect(getRowByAmount(page, 'UAH 125.50')).toContainText('Transport / Taxi');
    await expect(getRowByAmount(page, 'UAH 125.50')).toContainText('typed note');
  });

  test('keeps the changed note of an edited transaction, and saves it', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 45.25').getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit transaction' })).toBeVisible();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await page.getByLabel('Note').fill('typed note');

    await loseConnection(page);
    await failToSave(page, 'Save changes');
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await expect(page.getByLabel('Note')).toHaveValue('typed note');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
    await expect(getRowByAmount(page, 'UAH 45.25')).toContainText('typed note');
  });
});

const getSpaceBeforeText = (icon: Locator): Promise<number> =>
  icon.evaluate((element) => {
    const text = element.nextSibling;

    if (text === null) {
      throw new Error('The icon has no text after it');
    }

    const range = document.createRange();
    range.selectNodeContents(text);

    return range.getBoundingClientRect().left - element.getBoundingClientRect().right;
  });

interface ImportRow {
  Date: string;
  Category: string;
  Subcategory?: string;
  Type: string;
  Amount: string;
  Currency: string;
}

const buildIncomeRow = (day: string, amount: string): ImportRow => ({
  Date: `${day} 09:00:00`,
  Category: 'Salary',
  Type: 'Income',
  Amount: amount,
  Currency: 'UAH',
});

const buildMarchRowList = (rowCount: number) =>
  Array.from({ length: rowCount }, (_row, index) =>
    buildIncomeRow('03/01/2024', `${index + ONE_ROW}.00`),
  );

const importRows = async (page: Page, rowList: ImportRow[]): Promise<void> => {
  await page.goto('/transactions/import');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'income.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rowList)),
  });
  await page.getByRole('button', { name: 'Preview import' }).click();
  await page.getByRole('button', { name: `Import ${rowList.length} transactions` }).click();
  await expect(page.getByText(`Transactions imported: ${rowList.length}`)).toBeVisible();
};

const importIncomeRows = async (page: Page, rowCount: number): Promise<void> => {
  await importRows(page, buildMarchRowList(rowCount));
};

const editNote = async (page: Page, row: Locator, note: string): Promise<void> => {
  await row.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit transaction' })).toBeVisible();
  await page.getByLabel('Note').fill(note);
  await page.getByRole('button', { name: 'Save changes' }).click();
};

const confirmDelete = async (page: Page, row: Locator): Promise<void> => {
  await row.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
};

test.describe('transactions: delete inside a view of the list', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('keeps the search and shows the remaining matches', async ({ page }) => {
    const draft = { category: 'Groceries', subcategory: 'Market', note: 'Farmers market honey' };
    await addExpense(page, { ...draft, amount: '64.00', date: '2024-03-08' });
    await addExpense(page, { ...draft, amount: '65.00', date: '2024-03-09' });
    await page.goto(`/transactions?period=${SAMPLE_PERIOD}&search=honey`);
    await expect(getAmountList(page)).toHaveText(['UAH 65.00', 'UAH 64.00']);

    await confirmDelete(page, getRowByAmount(page, 'UAH 65.00'));

    await expect(getAmountList(page)).toHaveText(['UAH 64.00']);
    await expect(page).toHaveURL(/search=honey/);
  });

  test('goes from page 2 to page 1 when the filtered list has one page left', async ({ page }) => {
    await importIncomeRows(page, INCOME_ROWS_OVER_ONE_PAGE);
    await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=income&page=2`);
    await expect(getAmountList(page)).toHaveCount(ONE_ROW);

    await confirmDelete(page, page.getByRole('main').getByRole('listitem'));

    await expect(getAmountList(page)).toHaveCount(PAGE_SIZE);
    await expect(page).toHaveURL(/type=income/);
    await expect(page).not.toHaveURL(/page=2/);
  });

  test('takes a row deleted with its own button out of the selection', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 30.00').getByRole('checkbox').check();
    await getRowByAmount(page, 'UAH 80.00').getByRole('checkbox').check();
    await expect(page.getByRole('region', { name: '2 selected' })).toBeVisible();

    await confirmDelete(page, getRowByAmount(page, 'UAH 80.00'));

    await expect(page.getByRole('region', { name: '1 selected' })).toBeVisible();
    await expect(getRowByAmount(page, 'UAH 30.00').getByRole('checkbox')).toBeChecked();
  });

  test('drops the rows that are already gone after a bulk delete', async ({ page }) => {
    const remainingAmountList = SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter(
      (amount) => amount !== 'UAH 80.00',
    );
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 80.00').getByRole('checkbox').check();
    const otherPage = await page.context().newPage();
    await openSampleTransactionList(otherPage);
    await confirmDelete(otherPage, getRowByAmount(otherPage, 'UAH 80.00'));
    await expect(getAmountList(otherPage)).toHaveText(remainingAmountList);
    await otherPage.close();

    await page
      .getByRole('region', { name: '1 selected' })
      .getByRole('button', { name: 'Delete' })
      .click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(getAmountList(page)).toHaveText(remainingAmountList);
  });
});

const openBulkDeleteDialog = async (page: Page, count: number): Promise<Locator> => {
  await page
    .getByRole('region', { name: `${count} selected` })
    .getByRole('button', { name: 'Delete' })
    .press('Enter');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  return dialog;
};

const failToDelete = async (page: Page, dialog: Locator): Promise<void> => {
  const failedRequest = page.waitForEvent('requestfailed');
  await dialog.getByRole('button', { name: 'Delete' }).press('Enter');
  await failedRequest;
  await expect(dialog.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused();
};

const expectSelectedRows = async (page: Page): Promise<void> => {
  await expect(getRowByAmount(page, FIRST_SELECTED_AMOUNT).getByRole('checkbox')).toBeChecked();
  await expect(getRowByAmount(page, SECOND_SELECTED_AMOUNT).getByRole('checkbox')).toBeChecked();
};

const selectAllRows = async (page: Page): Promise<void> => {
  await page.getByRole('main').getByRole('listitem').first().getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Select all' }).click();
};

const deleteFirstRowInAnotherTab = async (page: Page, address: string): Promise<void> => {
  const otherPage = await page.context().newPage();
  await otherPage.goto(address);
  await expect(getAmountList(otherPage)).toHaveCount(TWO_ROWS);
  await confirmDelete(otherPage, otherPage.getByRole('main').getByRole('listitem').first());
  await expect(getAmountList(otherPage)).toHaveCount(ONE_ROW);
  await otherPage.close();
};

const deleteTransportRowInAnotherTab = async (page: Page): Promise<void> => {
  const [amount = ''] = SAMPLE_TRANSPORT_AMOUNT_LIST;
  const otherPage = await page.context().newPage();
  await openSampleTransactionList(otherPage);
  await confirmDelete(otherPage, getRowByAmount(otherPage, amount));
  await expect(getAmountList(otherPage)).toHaveText(
    SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter((sampleAmount) => sampleAmount !== amount),
  );
  await otherPage.close();
};

const expectPartialMessage = async (page: Page): Promise<void> => {
  const message = page.getByRole('main').getByRole('alert');
  await expect(message).toHaveText(PARTIAL_TEXT);
  await expect(message).toBeInViewport({ ratio: WHOLE });
  await expect(page.getByRole('alertdialog')).toHaveCount(NONE);
};

test.describe('transactions: a bulk delete that does not delete everything', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('keeps the page and the selection while the connection is lost', async ({ page }) => {
    await openSampleTransactionList(page);
    const address = page.url();
    await getRowByAmount(page, FIRST_SELECTED_AMOUNT).getByRole('checkbox').check();
    await getRowByAmount(page, SECOND_SELECTED_AMOUNT).getByRole('checkbox').check();

    await loseConnection(page);
    const dialog = await openBulkDeleteDialog(page, TWO_ROWS);
    await failToDelete(page, dialog);
    await failToDelete(page, dialog);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
    await expectSelectedRows(page);
    expect(page.url()).toBe(address);

    await openBulkDeleteDialog(page, TWO_ROWS);
    await failToDelete(page, dialog);
    await restoreConnection(page);
    await dialog.getByRole('button', { name: 'Delete' }).press('Enter');
    await expect(getAmountList(page)).toHaveText(
      SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.filter(
        (amount) => amount !== FIRST_SELECTED_AMOUNT && amount !== SECOND_SELECTED_AMOUNT,
      ),
    );
  });

  test('says inside a category what was gone, above the empty list', async ({ page }) => {
    await page.goto(`/transactions/by-category?period=${SAMPLE_PERIOD}`);
    await page.getByRole('link', { name: 'View Transport transactions' }).click();
    await expect(getAmountList(page)).toHaveText(SAMPLE_TRANSPORT_AMOUNT_LIST);
    await selectAllRows(page);
    await deleteTransportRowInAnotherTab(page);

    const dialog = await openBulkDeleteDialog(page, TWO_ROWS);
    await dialog.getByRole('button', { name: 'Delete' }).press('Enter');

    await expect(page.getByText('No transactions in this category')).toBeVisible();
    await expectPartialMessage(page);
  });

  test('says on the page before what was gone, when the last page is empty', async ({ page }) => {
    const lastPageAddress = `/transactions?period=${SAMPLE_PERIOD}&type=income&page=2`;
    await importIncomeRows(page, INCOME_ROWS_OVER_ONE_PAGE + ONE_ROW);
    await page.goto(lastPageAddress);
    await expect(getAmountList(page)).toHaveCount(TWO_ROWS);
    await selectAllRows(page);
    await deleteFirstRowInAnotherTab(page, lastPageAddress);

    const dialog = await openBulkDeleteDialog(page, TWO_ROWS);
    await dialog.getByRole('button', { name: 'Delete' }).press('Enter');

    await expect(getAmountList(page)).toHaveCount(PAGE_SIZE);
    await expect(page).toHaveURL(/type=income/);
    await expect(page).not.toHaveURL(/page=2/);
    await expectPartialMessage(page);
  });
});

test.describe('transactions: save inside a view of the list', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('keeps the filter and the sort after an edit', async ({ page }) => {
    await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=income&sortBy=amount`);
    await editNote(page, getRowByAmount(page, 'UAH 5,000.00'), 'March salary');

    await expect(getRowByAmount(page, 'UAH 5,000.00')).toContainText('March salary');
    await expect(page).toHaveURL(/type=income/);
    await expect(page).toHaveURL(/sortBy=amount/);
    await expect(getAmountList(page)).toHaveCount(SAMPLE_INCOME_AMOUNT_LIST.length);
  });

  test('keeps the filter and the sort after an add', async ({ page }) => {
    await page.goto(
      `/transactions?period=${SAMPLE_PERIOD}&type=expense&sortBy=amount&sortOrder=asc`,
    );
    await page.getByRole('link', { name: 'Add transaction' }).click();
    await saveExpense(page, {
      amount: '1.00',
      category: 'Transport',
      subcategory: 'Taxi',
      date: '2024-03-25',
      note: 'Tip',
    });

    await expect(page).toHaveURL(/type=expense/);
    await expect(page).toHaveURL(/sortBy=amount&sortOrder=asc/);
    await expect(getAmountList(page).first()).toHaveText('UAH 1.00');
  });

  test('returns to the page of the edited row when many rows share its date', async ({ page }) => {
    await importIncomeRows(page, INCOME_ROWS_OVER_ONE_PAGE);
    await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=income&page=2`);
    const lastRow = page.getByRole('main').getByRole('listitem');
    await editNote(page, lastRow, 'Last row');

    await expect(page).toHaveURL(/page=2/);
    await expect(lastRow).toHaveCount(ONE_ROW);
    await expect(lastRow).toContainText('Last row');
  });

  for (const linkName of ['Edit', 'Duplicate', 'Add transaction']) {
    test(`returns to the same page and filter after "${linkName}" and "Cancel"`, async ({
      page,
    }) => {
      await importIncomeRows(page, INCOME_ROWS_OVER_ONE_PAGE);
      await page.goto(`/transactions?period=${SAMPLE_PERIOD}&type=income&page=2`);
      await page.getByRole('main').getByRole('link', { name: linkName }).click();
      await page.getByRole('link', { name: 'Cancel' }).click();

      await expect(getAmountList(page)).toHaveCount(ONE_ROW);
      await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}&page=2&.*type=income`));
    });
  }

  test('returns to the same filter when the transaction to edit is gone', async ({ page }) => {
    await page.goto(
      `/transactions/${UNKNOWN_TRANSACTION_ID}/edit?period=${SAMPLE_PERIOD}&type=income`,
    );

    await expect(getAmountList(page)).toHaveText(SAMPLE_INCOME_AMOUNT_LIST);
    await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}&.*type=income`));
  });
});

test.describe('transactions: filter, sort, search', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
    await openSampleTransactionList(page);
  });

  test('lists the month newest first by default', async ({ page }) => {
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
  });

  test('filters by type', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Filter by type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();

    await expect(page).toHaveURL(/type=income/);
    await expect(getAmountList(page)).toHaveText(SAMPLE_INCOME_AMOUNT_LIST);
  });

  test('filters by category and clears the filters', async ({ page }) => {
    await page.getByRole('button', { name: 'All categories' }).click();
    await page
      .getByRole('listbox', { name: 'All categories' })
      .getByRole('option', { name: 'Transport' })
      .click();
    await page
      .getByRole('listbox', { name: 'Transport' })
      .getByRole('option', { name: 'All Transport' })
      .click();

    await expect(page).toHaveURL(/categoryId=/);
    await expect(getAmountList(page)).toHaveText(SAMPLE_TRANSPORT_AMOUNT_LIST);

    await page.getByRole('button', { name: 'Clear filters' }).click();

    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
  });

  test('sorts by amount ascending', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Sort by' }).click();
    await page.getByRole('option', { name: 'Amount' }).click();
    await expect(page).toHaveURL(/sortBy=amount/);

    await page.getByRole('combobox', { name: 'Sort order' }).click();
    await page.getByRole('option', { name: 'Ascending' }).click();

    await expect(page).toHaveURL(/sortOrder=asc/);
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_AMOUNT_ASCENDING);
  });

  test('searches by note', async ({ page }) => {
    await addExpense(page, {
      amount: '64.00',
      category: 'Groceries',
      subcategory: 'Market',
      date: '2024-03-08',
      note: 'Farmers market honey',
    });

    await page.getByRole('searchbox', { name: 'Search transactions by note' }).fill('honey');

    await expect(page).toHaveURL(/search=honey/);
    await expect(getAmountList(page)).toHaveText(['UAH 64.00']);

    await page.getByRole('searchbox', { name: 'Search transactions by note' }).fill('zzz-no-match');

    await expect(page.getByText('No transactions match your search')).toBeVisible();
  });

  test('moves between months with the month navigator', async ({ page }) => {
    await page.getByRole('button', { name: 'Previous month' }).click();

    await expect(page).toHaveURL(/period=2024-02/);
    await expect(page.getByText('February 2024')).toBeVisible();
    await expect(page.getByText('No transactions for this month')).toBeVisible();

    await page.getByRole('button', { name: 'Next month' }).click();

    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
  });
});

test.describe('transactions: the month navigator', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('moves two months on a double click', async ({ page }) => {
    await openSampleTransactionList(page);
    await page.getByRole('button', { name: 'Previous month' }).dblclick();

    await expect(page).toHaveURL(/period=2024-01/);
    await expect(page.getByText('January 2024')).toBeVisible();
  });

  test('drops a deleted category when the month changes before the first drop has loaded', async ({
    page,
  }) => {
    const pageLoad: { release?: () => void } = {};
    const released = new Promise<void>((resolve) => {
      pageLoad.release = resolve;
    });
    await page.route(ADDRESS_WITHOUT_CATEGORY, async (route) => {
      if (checkIsPageLoadWithoutCategory(route.request())) {
        await released;
      }
      await route.continue();
    });
    const firstDrop = page.waitForRequest(checkIsPageLoadWithoutCategory);

    await page.goto(`/transactions?period=2024-02&categoryId=${DELETED_CATEGORY_ID}`);
    await firstDrop;
    await page.getByRole('button', { name: 'Next month' }).click();
    pageLoad.release?.();

    await expect(page).toHaveURL(/\/transactions\?period=2024-03$/);
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
  });

  test('stops at January 2000 and at December of next year', async ({ page }) => {
    await page.goto('/transactions?period=2000-02');
    await page.getByRole('button', { name: 'Previous month' }).click();

    await expect(page).toHaveURL(/period=2000-01/);
    await expect(page.getByText('January 2000')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Previous year' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Next month' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Next year' })).toBeEnabled();

    await page.goto(`/transactions?period=${LAST_YEAR}-11`);
    await page.getByRole('button', { name: 'Next month' }).click();

    await expect(page).toHaveURL(new RegExp(`period=${LAST_YEAR}-12`));
    await expect(page.getByText(`December ${LAST_YEAR}`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Next year' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Previous month' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Previous year' })).toBeEnabled();
  });

  for (const period of PERIOD_OUT_OF_BOUNDS_LIST) {
    test(`opens the latest month for the period ${period} outside the bounds`, async ({ page }) => {
      await page.goto(`/transactions?period=${period}`);

      await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
      await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
    });
  }
});

test.describe('transactions: by-category drill-down', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('shows category totals and drills into one category', async ({ page }) => {
    await page.goto(`/transactions/by-category?period=${SAMPLE_PERIOD}`);

    const groceries = page.getByRole('button', { name: /^Groceries Expense 2 transactions/ });
    await expect(groceries).toContainText('UAH 200.50');
    await expect(
      page.getByRole('button', { name: /^Transport Expense 2 transactions/ }),
    ).toContainText('UAH 75.25');

    await expect(page.getByRole('link', { name: 'View Salary transactions' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salary' })).toBeHidden();

    await page.getByRole('link', { name: 'View Transport transactions' }).click();

    await expect(page).toHaveURL(/\/transactions\/by-category\/[\w-]+\?period=2024-03/);
    await expect(page.getByRole('heading', { name: 'Transport' })).toBeVisible();
    await expect(getAmountList(page)).toHaveText(SAMPLE_TRANSPORT_AMOUNT_LIST);

    await page.getByRole('link', { name: 'Back to categories' }).click();

    await expect(page.getByRole('heading', { name: 'By category' })).toBeVisible();
  });

  for (const [name, viewport] of Object.entries(VIEWPORT_BY_NAME)) {
    test(`lines up the totals and closes the frame of every category on a ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/transactions/by-category?period=${SAMPLE_PERIOD}`);
      const categoryList = page.locator('[data-slot="accordion-item"]');
      await expect(categoryList.filter({ hasText: 'Transport' })).toBeVisible();

      const totalEndList = await page
        .getByLabel('Category total')
        .evaluateAll((elementList) =>
          elementList.map((element) => Math.round(element.getBoundingClientRect().right)),
        );
      const bottomBorderList = await categoryList.evaluateAll((elementList) =>
        elementList.map((element) => getComputedStyle(element).borderBottomWidth),
      );

      expect(totalEndList).toHaveLength(SAMPLE_TOP_LEVEL_CATEGORY_COUNT);
      expect([...new Set(totalEndList)]).toHaveLength(ONE_LINE);
      expect(bottomBorderList).toEqual(
        Array.from({ length: SAMPLE_TOP_LEVEL_CATEGORY_COUNT }).fill('1px'),
      );
    });
  }
});

test.describe('transactions: the small spaces of the by-category pages', () => {
  test('keeps 4 px between subcategories, between the lines of a transaction and in the back link', async ({
    page,
  }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(TWO_SUBCATEGORIES_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();
    await page.getByRole('button', { name: 'Import 2 transactions' }).click();
    await expect(page.getByText('Transactions imported: 2')).toBeVisible();

    await page.goto(`/transactions/by-category?period=${SAMPLE_PERIOD}`);
    await page.getByRole('button', { name: /^Food/ }).click();
    const subcategory = page.getByRole('listitem').filter({ hasText: 'Bakery' });
    await expectSmallSpaceBetweenChildren(subcategory.locator('..'), 'column');

    await subcategory.getByRole('link').click();
    const amount = getAmountList(page);
    await expect(amount).toHaveText(['UAH 10.25']);
    await expectSmallSpaceBetweenChildren(amount.locator('../..'), 'column');

    const backIcon = page.getByRole('link', { name: 'Back to categories' }).locator('svg');
    expectSmallSpaces([await getSpaceBeforeText(backIcon)]);
  });
});

const getFormFieldList = (page: Page): FormField[] => [
  {
    field: getFormField(page, 'Amount'),
    control: getFormField(page, 'Amount').locator('input'),
    message: AMOUNT_ERROR_TEXT,
  },
  {
    field: getFormField(page, 'Currency'),
    control: getFormField(page, 'Currency').locator('button'),
    message: 'Choose a valid currency.',
  },
  {
    field: getFormField(page, 'Category'),
    control: getFormField(page, 'Category').locator('button'),
    message: CATEGORY_ERROR_TEXT,
  },
  {
    field: getFormField(page, 'Date'),
    control: getFormField(page, 'Date').locator('input'),
    message: DATE_ERROR_TEXT,
  },
];

test.describe('transactions: the first wrong field of the form', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('gets the focus and says why it is wrong, with the keyboard alone', async ({ page }) => {
    await page.goto('/transactions/new');
    const address = page.url();
    const category = page.getByRole('combobox', { name: 'Category, Select a category' });
    const note = page.getByLabel('Note');
    const amount = page.getByLabel('Amount');
    await expect(amount).toBeVisible();
    await amount.focus();

    await page.keyboard.type('12.50');
    await pressTabUntilFocused(page, note);
    await page.keyboard.type('Coffee');
    await page.keyboard.press('Enter');

    await expect(category).toBeFocused();
    await expect(category).toHaveAttribute('aria-expanded', 'false');
    await expect(category).toHaveAttribute('aria-invalid', 'true');
    await expect(category).toHaveAccessibleDescription('Choose a category.');
    await expect(page.getByRole('listbox')).toHaveCount(NONE);
    expect(page.url()).toBe(address);

    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('listbox', { name: 'Category', exact: true })).toBeVisible();
    await expect(page.getByRole('option').first()).toBeFocused();
    await page.keyboard.type('Transport');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');

    const chosenCategory = page.getByRole('combobox', { name: /^Category, Transport \/ / });
    await expect(chosenCategory).toBeFocused();
    await expect(chosenCategory).not.toHaveAttribute('aria-invalid');
    await expect(page.getByText('Choose a category.')).toBeHidden();
  });

  test('shows its focus also to a user of the mouse', async ({ page }) => {
    await forceTheme(page, 'light');
    await page.goto('/transactions/new');
    const category = page.getByRole('combobox', { name: 'Category, Select a category' });
    await expect(category).toHaveCSS('box-shadow', 'none');
    await page.getByLabel('Amount').fill('12.50');

    await page.getByRole('button', { name: 'Add transaction' }).click();

    await expect(category).toBeFocused();
    await expect(category).toHaveAttribute('aria-expanded', 'false');
    await expect(category).not.toHaveCSS('box-shadow', 'none');
    await expect(category).toHaveCSS('border-color', ERROR_COLOR_BY_THEME.light);
  });

  test('has the names of the currency and the category in Ukrainian', async ({ page }) => {
    await page.goto('/uk/transactions/new');

    await expect(
      page.getByRole('combobox', { name: `Валюта, ${ACCOUNT_CURRENCY}`, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Категорія, Оберіть категорію', exact: true }),
    ).toBeVisible();
  });
});

test.describe('transactions: the look of the form', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  for (const [name, viewport] of Object.entries(VIEWPORT_BY_NAME)) {
    for (const [theme, errorColor] of Object.entries(ERROR_COLOR_BY_THEME)) {
      test(`keeps the fields and their messages in place on a ${name} in the ${theme} theme`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await forceTheme(page, theme);
        await page.goto('/transactions/new');
        const fieldList = getFormFieldList(page);
        const currency = getFormField(page, 'Currency').locator('button');
        const category = getFormField(page, 'Category').locator('button');

        await expect(currency).toHaveText(`${ACCOUNT_CURRENCY}▼`);
        await expect(category).toHaveText('Select a category');
        await Promise.all(
          fieldList.map(async (formField) => {
            await expectFieldSize(formField);
            await expect(formField.control).not.toHaveCSS('border-color', errorColor);
          }),
        );

        await currency.click();
        await page.getByRole('option', { name: ACCOUNT_CURRENCY, exact: true }).click();
        await page.getByLabel('Date').fill(DATE_OUT_OF_BOUNDS);
        await page.getByLabel('Date').press('Enter');

        await expect(currency).toHaveText('Select a currency▼');
        await expect(category).toHaveText('Select a category');
        await Promise.all(
          fieldList.map(async (formField) => {
            await expectMessageUnderField(formField);
            await expectFieldSize(formField);
            await expect(formField.control).toHaveCSS('border-color', errorColor);
          }),
        );
      });
    }
  }
});

test.describe('transactions: the hint of the amount', () => {
  test('has the decimal mark of the language', async ({ page }) => {
    await createCategory(page, 'Groceries');
    await page.goto('/transactions/new');
    await expect(page.getByLabel('Amount')).toHaveAttribute('placeholder', '0.00');

    await page.goto('/uk/transactions/new');
    await expect(page.getByLabel('Сума')).toHaveAttribute('placeholder', '0,00');
  });
});

test.describe('transactions: a long name of the chosen category', () => {
  for (const [name, viewport] of Object.entries(VIEWPORT_BY_NAME)) {
    for (const [kind, category] of Object.entries(LONG_CATEGORY_BY_KIND)) {
      test(`is whole in the form on a ${name} with names ${kind}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await createLongCategory(page, category);
        await page.goto('/transactions/new');

        await expectWholeNameInForm(page, category);
        await expectListUnderField(page);
      });
    }
  }

  for (const [kind, category] of Object.entries(LONG_CATEGORY_BY_KIND)) {
    test(`is whole in the filter on a phone with names ${kind}`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await createLongCategory(page, category);
      await page.goto('/transactions');
      const trigger = page.getByRole('button', { name: 'All categories' });

      await chooseLongCategory(page, { trigger, listName: 'All categories', category });

      await expect(page).toHaveURL(/categoryId=/);
      await expectWholeNameInField(page, trigger, category);
    });
  }
});

const WRONG_AMOUNT = '0';
const SAVED_AMOUNT = '199.99';
const SAVED_AMOUNT_TEXT = 'UAH 199.99';

const NEW_FORM = {
  submitName: 'Add transaction',
  open: async (page: Page): Promise<void> => {
    await page.goto('/transactions/new');
    await expect(page.getByLabel('Date')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  },
};

const EDIT_FORM = {
  submitName: 'Save changes',
  open: async (page: Page): Promise<void> => {
    await openSampleTransactionList(page);
    await getRowByAmount(page, 'UAH 45.25').getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
  },
};

const WRONG_VALUE_CLICK_LIST = [
  {
    title: 'a wrong amount in the new form on a desktop',
    form: NEW_FORM,
    viewport: DESKTOP_VIEWPORT,
    label: 'Amount',
    value: WRONG_AMOUNT,
    messageList: [AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT],
    focusedLabel: 'Amount',
  },
  ...Object.entries(VIEWPORT_BY_NAME).map(([name, viewport]) => ({
    title: `a wrong date in the new form on a ${name}`,
    form: NEW_FORM,
    viewport,
    label: 'Date',
    value: DATE_OUT_OF_BOUNDS,
    messageList: [AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT, DATE_ERROR_TEXT],
    focusedLabel: 'Amount',
  })),
  {
    title: 'a wrong amount in the edit form on a desktop',
    form: EDIT_FORM,
    viewport: DESKTOP_VIEWPORT,
    label: 'Amount',
    value: WRONG_AMOUNT,
    messageList: [AMOUNT_ERROR_TEXT],
    focusedLabel: 'Amount',
  },
  {
    title: 'a wrong date in the edit form on a desktop',
    form: EDIT_FORM,
    viewport: DESKTOP_VIEWPORT,
    label: 'Date',
    value: DATE_OUT_OF_BOUNDS,
    messageList: [DATE_ERROR_TEXT],
    focusedLabel: 'Date',
  },
];

const RIGHT_VALUE_CLICK_LIST = [
  {
    title: 'new',
    submitName: NEW_FORM.submitName,
    openFilled: async (page: Page): Promise<void> => {
      await NEW_FORM.open(page);
      await fillExpense(page, {
        amount: '1.00',
        category: 'Transport',
        subcategory: 'Taxi',
        date: '2024-03-25',
        note: 'typed note',
      });
    },
    savedAmountList: [SAVED_AMOUNT_TEXT, ...SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING],
  },
  {
    title: 'edit',
    submitName: EDIT_FORM.submitName,
    openFilled: EDIT_FORM.open,
    savedAmountList: SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING.map((amount) =>
      amount === 'UAH 45.25' ? SAVED_AMOUNT_TEXT : amount,
    ),
  },
];

test.describe('transactions: the first click on the save button', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  for (const {
    title,
    form,
    viewport,
    label,
    value,
    messageList,
    focusedLabel,
  } of WRONG_VALUE_CLICK_LIST) {
    test(`submits once from ${title}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await form.open(page);
      await page.getByLabel(label).fill(value);
      const saveCounter = await countSaves(page);

      await clickWithPressTime(page, form.submitName);

      await expect(getFieldMessageList(page)).toHaveText(messageList);
      await expect(page.getByLabel(focusedLabel)).toBeFocused();
      await saveCounter.expectOneSubmitWithoutRequest();
    });
  }

  for (const { title, submitName, openFilled, savedAmountList } of RIGHT_VALUE_CLICK_LIST) {
    test(`saves right values once from the amount of the ${title} form`, async ({ page }) => {
      await openFilled(page);
      await page.getByLabel('Amount').fill(SAVED_AMOUNT);
      const saveCounter = await countSaves(page);

      await clickWithPressTime(page, submitName);

      await expect(getAmountList(page)).toHaveText(savedAmountList);
      saveCounter.expectOneRequest();
    });

    test(`saves a corrected amount once in the ${title} form`, async ({ page }) => {
      await openFilled(page);
      await page.getByLabel('Amount').fill(WRONG_AMOUNT);
      await page.getByLabel('Note').focus();
      await expect(getFieldMessageList(page)).toHaveText([AMOUNT_ERROR_TEXT]);
      await page.getByLabel('Amount').fill(SAVED_AMOUNT);
      const saveCounter = await countSaves(page);

      await clickWithPressTime(page, submitName);

      await expect(getAmountList(page)).toHaveText(savedAmountList);
      saveCounter.expectOneRequest();
    });
  }

  test('does nothing when the mouse is released outside the button', async ({ page }) => {
    await NEW_FORM.open(page);
    await page.getByLabel('Amount').fill(WRONG_AMOUNT);
    const saveCounter = await countSaves(page);

    await page.getByRole('button', { name: NEW_FORM.submitName }).hover();
    await page.mouse.down();
    await page.getByRole('heading', { name: 'Add transaction' }).hover();
    await page.mouse.up();

    await expect(page.getByLabel('Amount')).toBeFocused();
    await expect(getFieldMessageList(page)).toHaveCount(NONE);
    await saveCounter.expectNoSubmit();

    await page.getByLabel('Note').click();
    await expect(getFieldMessageList(page)).toHaveText([AMOUNT_ERROR_TEXT]);
    await saveCounter.expectNoSubmit();
  });
});

const NARROW_PHONE_VIEWPORT = { width: 360, height: 800 };
const HEADER_VIEWPORT_LIST = [
  NARROW_PHONE_VIEWPORT,
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
];
const LEFT_EDGE = 0;
const BREAD_INDEX = 4;
const FEBRUARY_AMOUNT = 'UAH 777.00';
const OLD_AMOUNT = 'UAH 19.99';
const FUTURE_AMOUNT = 'UAH 20.28';
const TAB_COUNT_LIMIT = 40;
const ALL_MONTHS_ADDRESS = `/transactions?period=${SAMPLE_PERIOD}&allMonths=true`;
const HEADER_TEXT_LIST = [
  {
    language: 'English',
    prefix: '',
    title: 'Transactions',
    nextMonth: 'Next month',
    allMonths: 'All months',
    exportName: 'Export',
    addTransaction: 'Add transaction',
  },
  {
    language: 'Ukrainian',
    prefix: '/uk',
    title: 'Транзакції',
    nextMonth: 'Наступний місяць',
    allMonths: 'Усі місяці',
    exportName: 'Експорт',
    addTransaction: 'Додати транзакцію',
  },
];

const getAllMonthsSwitch = (page: Page): Locator =>
  page.getByRole('button', { name: 'All months', exact: true });

const expectAllMonths = async (page: Page): Promise<void> => {
  await expect(getAllMonthsSwitch(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}&allMonths=true`));
};

const addExpensesInTwoMonths = async (page: Page): Promise<void> => {
  const draft = { category: 'Groceries', subcategory: 'Market' };
  await addExpense(page, {
    ...draft,
    amount: '64.00',
    date: '2024-01-08',
    note: 'Farmers market honey',
  });
  await addExpense(page, { ...draft, amount: '65.00', date: '2024-03-08', note: 'Bread' });
};

test.describe('transactions: all months', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('finds a note of another month, exports it, and returns to the first month', async ({
    page,
  }, testInfo) => {
    await addExpensesInTwoMonths(page);
    await openSampleTransactionList(page);
    const marchAmountList = [...SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING];
    marchAmountList.splice(BREAD_INDEX, NONE, 'UAH 65.00');
    await expect(getAmountList(page)).toHaveText(marchAmountList);

    await getAllMonthsSwitch(page).click();
    await expect(getAmountList(page)).toHaveText([...marchAmountList, 'UAH 64.00']);
    await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toHaveCount(NONE);
    await page.getByRole('searchbox', { name: 'Search transactions by note' }).fill('honey');
    await expect(getAmountList(page)).toHaveText(['UAH 64.00']);
    await expectAllMonths(page);
    const download = await exportAs(page, 'Export as JSON');
    expect(JSON.parse(await readDownload(download, testInfo))).toEqual([
      expect.objectContaining({ Amount: '64.00', Note: 'Farmers market honey' }),
    ]);

    await page.getByRole('searchbox', { name: 'Search transactions by note' }).fill('');
    await expect(getAmountList(page)).toHaveText([...marchAmountList, 'UAH 64.00']);
    await getAllMonthsSwitch(page).click();

    await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
    await expect(getAmountList(page)).toHaveText(marchAmountList);
  });

  test('keeps the shown month through a reload and a change of the language', async ({
    page,
    account,
  }) => {
    await page.goto('/transactions');
    await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
    await getAllMonthsSwitch(page).click();
    await expect(page).toHaveURL(new RegExp(`\\?period=${SAMPLE_PERIOD}&allMonths=true$`));

    await page.reload();
    await expectAllMonths(page);
    await page.getByRole('button', { name: account.firstName }).click();
    await page.getByRole('menuitemradio', { name: 'Ukrainian' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    const ukrainianSwitch = page.getByRole('button', { name: 'Усі місяці', exact: true });
    await expect(ukrainianSwitch).toHaveAttribute('aria-pressed', 'true');
    await ukrainianSwitch.click();

    await expect(page.getByText('Березень 2024')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/uk/transactions\\?period=${SAMPLE_PERIOD}$`));
  });

  test('opens one month from the menu', async ({ page }) => {
    await page.goto(ALL_MONTHS_ADDRESS);
    await expectAllMonths(page);

    await page.getByRole('navigation').getByRole('link', { name: 'By date', exact: true }).click();

    await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
    await expect(getAllMonthsSwitch(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('works with the keyboard alone and keeps the focus', async ({ page }) => {
    await importRows(page, [
      buildIncomeRow('02/01/2024', '777.00'),
      buildIncomeRow('02/02/2024', '778.00'),
    ]);
    await openSampleTransactionList(page);
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
    const allMonthsSwitch = getAllMonthsSwitch(page);
    await pressTabUntilFocused(page, allMonthsSwitch, TAB_COUNT_LIMIT);

    await page.keyboard.press('Space');
    await expect(allMonthsSwitch).toHaveAttribute('aria-pressed', 'true');
    await expect(getRowByAmount(page, FEBRUARY_AMOUNT)).toBeVisible();
    await expect(allMonthsSwitch).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(allMonthsSwitch).toHaveAttribute('aria-pressed', 'false');
    await expect(getAmountList(page)).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
    await expect(allMonthsSwitch).toBeFocused();
  });
});

const expectFirstPage = async (page: Page): Promise<void> => {
  await expect(getAmountList(page)).toHaveCount(PAGE_SIZE);
  await expectAllMonths(page);
  await expect(page).toHaveURL(/type=income/);
  await expect(page).not.toHaveURL(/page=2/);
};

test.describe('transactions: delete in all months', () => {
  test.beforeEach(async ({ page }) => {
    await importRows(page, [
      ...buildMarchRowList(PAGE_SIZE),
      buildIncomeRow('02/01/2024', '777.00'),
    ]);
    await page.goto(`${ALL_MONTHS_ADDRESS}&type=income&page=2`);
    await expect(getAmountList(page)).toHaveText([FEBRUARY_AMOUNT]);
  });

  test('shows the page before when the only row of the last page is deleted', async ({ page }) => {
    await confirmDelete(page, page.getByRole('main').getByRole('listitem'));

    await expectFirstPage(page);
  });

  test('shows the page before when the last page is deleted as a selection', async ({ page }) => {
    await page.getByRole('main').getByRole('listitem').getByRole('checkbox').check();
    const dialog = await openBulkDeleteDialog(page, ONE_ROW);
    await dialog.getByRole('button', { name: 'Delete' }).press('Enter');

    await expectFirstPage(page);
  });
});

test.describe('transactions: dates outside the bounds of the month', () => {
  test('are shown in all months only, and can be deleted there', async ({ page }) => {
    await importRows(page, [
      buildIncomeRow('12/31/1999', '19.99'),
      buildIncomeRow(`01/01/${LAST_YEAR + YEAR_STEP}`, '20.28'),
    ]);
    await page.goto(`/transactions?period=${LAST_YEAR}-12`);
    await expect(page.getByText('No transactions for this month')).toBeVisible();
    await page.goto('/transactions?period=2000-01');
    await expect(page.getByText('January 2000')).toBeVisible();
    await expect(page.getByText('No transactions for this month')).toBeVisible();

    await getAllMonthsSwitch(page).click();
    await expect(getAmountList(page)).toHaveText([FUTURE_AMOUNT, OLD_AMOUNT]);
    await confirmDelete(page, getRowByAmount(page, OLD_AMOUNT));
    await expect(getAmountList(page)).toHaveText([FUTURE_AMOUNT]);
    await confirmDelete(page, getRowByAmount(page, FUTURE_AMOUNT));

    await expect(page.getByText('No transactions yet')).toBeVisible();
    await expect(getAllMonthsSwitch(page)).toHaveAttribute('aria-pressed', 'true');
  });
});

const returnToSamplePeriod = async (page: Page): Promise<void> => {
  await getAllMonthsSwitch(page).click();
  await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
  await expect(getAllMonthsSwitch(page)).toHaveAttribute('aria-pressed', 'false');
};

test.describe('transactions: the form opened from all months', () => {
  test('returns to the search after an edit, and then to the month from before', async ({
    page,
  }) => {
    await importSampleTransactions(page);
    await addExpensesInTwoMonths(page);
    await openSampleTransactionList(page);
    await getAllMonthsSwitch(page).click();
    const searchField = page.getByRole('searchbox', { name: 'Search transactions by note' });
    await searchField.fill('honey');
    await expect(getAmountList(page)).toHaveText(['UAH 64.00']);
    await expect(page).toHaveURL(/search=honey/);

    await editNote(page, getRowByAmount(page, 'UAH 64.00'), 'Buckwheat honey');

    await expect(getRowByAmount(page, 'UAH 64.00')).toContainText('Buckwheat honey');
    await expect(getAmountList(page)).toHaveText(['UAH 64.00']);
    await expect(searchField).toHaveValue('honey');
    await expectAllMonths(page);
    await returnToSamplePeriod(page);
  });

  test('returns to the filter and the sort after an add, also when the form was reloaded', async ({
    page,
  }) => {
    await importSampleTransactions(page);
    await page.goto(`${ALL_MONTHS_ADDRESS}&type=expense&sortBy=amount&sortOrder=asc`);
    await page.getByRole('link', { name: 'Add transaction' }).click();
    await expect(page).toHaveURL(/\/transactions\/new\?/);
    await page.reload();

    await saveExpense(page, {
      amount: '1.00',
      category: 'Transport',
      subcategory: 'Taxi',
      date: '2024-01-25',
      note: 'Tip',
    });

    await expect(getAmountList(page).first()).toHaveText('UAH 1.00');
    await expectAllMonths(page);
    await expect(page).toHaveURL(/sortBy=amount&sortOrder=asc&type=expense/);
    await returnToSamplePeriod(page);
    await expect(getRowByAmount(page, 'UAH 30.00')).toBeVisible();
    await expect(getRowByAmount(page, 'UAH 1.00')).toHaveCount(NONE);
  });
});

const expectSecondPage = async (page: Page): Promise<void> => {
  await expect(getAmountList(page)).toHaveText([FEBRUARY_AMOUNT]);
  await expectAllMonths(page);
  await expect(page).toHaveURL(/page=2&.*type=income/);
};

test.describe('transactions: the form opened from page 2 of all months', () => {
  test.beforeEach(async ({ page }) => {
    await importRows(page, [
      ...buildMarchRowList(PAGE_SIZE),
      buildIncomeRow('02/01/2024', '777.00'),
    ]);
    await page.goto(`${ALL_MONTHS_ADDRESS}&type=income&page=2`);
    await expect(getAmountList(page)).toHaveText([FEBRUARY_AMOUNT]);
  });

  test('returns to page 2 after an edit', async ({ page }) => {
    await editNote(page, getRowByAmount(page, FEBRUARY_AMOUNT), 'February salary');

    await expect(getRowByAmount(page, FEBRUARY_AMOUNT)).toContainText('February salary');
    await expectSecondPage(page);
  });

  for (const linkName of ['Edit', 'Duplicate', 'Add transaction']) {
    test(`returns to page 2 after "${linkName}", a reload and "Cancel"`, async ({ page }) => {
      await page.getByRole('main').getByRole('link', { name: linkName }).click();
      await expect(page.getByRole('link', { name: 'Cancel' })).toBeVisible();
      await page.reload();
      await page.getByRole('link', { name: 'Cancel' }).click();

      await expectSecondPage(page);
      await returnToSamplePeriod(page);
    });
  }
});

test.describe('transactions: an edit of a date outside the bounds of the month', () => {
  for (const { name, storedDate, date, shownDate } of [
    {
      name: 'before January 2000',
      storedDate: '12/31/1999',
      date: '2000-01-05',
      shownDate: 'Jan 5, 2000',
    },
    {
      name: 'after December of next year',
      storedDate: `01/01/${LAST_YEAR + YEAR_STEP}`,
      date: `${LAST_YEAR}-12-30`,
      shownDate: `Dec 30, ${LAST_YEAR}`,
    },
  ]) {
    test(`is saved after the date ${name} is corrected`, async ({ page }) => {
      await importRows(page, [
        buildIncomeRow('03/01/2024', '5.00'),
        buildIncomeRow(storedDate, '19.99'),
      ]);
      await page.goto(`${ALL_MONTHS_ADDRESS}&sortBy=amount`);
      await getRowByAmount(page, OLD_AMOUNT).getByRole('link', { name: 'Edit' }).click();
      await expect(page.getByLabel('Amount')).toHaveValue('19.99');
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByText(DATE_ERROR_TEXT)).toBeVisible();
      await expect(page).toHaveURL(/\/edit\?/);

      await page.getByLabel('Date').fill(date);
      await page.getByRole('button', { name: 'Save changes' }).click();

      await expect(getRowByAmount(page, OLD_AMOUNT)).toContainText(shownDate);
      await expectAllMonths(page);
    });
  }
});

const expectWholeInside = async (locator: Locator, width: number): Promise<void> => {
  await expect(locator).toBeVisible();
  const box = await getBox(locator);

  expect(box.x).toBeGreaterThanOrEqual(LEFT_EDGE);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(await checkHasSideOverflow(locator)).toBe(false);
};

test.describe('transactions: the header of the list', () => {
  for (const viewport of HEADER_VIEWPORT_LIST) {
    for (const text of HEADER_TEXT_LIST) {
      test(`is whole at ${viewport.width} px in ${text.language}, with the switch off and on`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${text.prefix}/transactions?period=2024-11`);
        const allMonthsSwitch = page.getByRole('button', { name: text.allMonths, exact: true });
        const nextMonth = page.getByRole('button', { name: text.nextMonth, exact: true });
        const alwaysShownList = [
          page.getByRole('heading', { name: text.title, exact: true }),
          allMonthsSwitch,
          page.getByRole('button', { name: text.exportName, exact: true }),
          page.getByRole('main').getByRole('link', { name: text.addTransaction, exact: true }),
        ];
        const expectWholeHeader = async (shownList: Locator[]): Promise<void> => {
          await Promise.all(
            shownList.map(async (shown) => expectWholeInside(shown, viewport.width)),
          );
          expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
        };
        await expect(allMonthsSwitch).toHaveAttribute('aria-pressed', 'false');
        await page.evaluate(async () => document.fonts.ready);

        await expectWholeHeader([...alwaysShownList, nextMonth.locator('..'), nextMonth]);

        await allMonthsSwitch.click();
        await expect(allMonthsSwitch).toHaveAttribute('aria-pressed', 'true');
        await expect(nextMonth).toHaveCount(NONE);
        await expectWholeHeader(alwaysShownList);
      });
    }
  }
});

const JANUARY_AMOUNT = 'UAH 64.00';
const SEARCH_IN_ALL_MONTHS = 'Search in all months';
const EMPTY_RESULT_TEXT_LIST = [
  {
    language: 'English',
    prefix: '',
    searchInAllMonths: SEARCH_IN_ALL_MONTHS,
    clearSearch: 'Clear search',
    clearFilters: 'Clear filters',
  },
  {
    language: 'Ukrainian',
    prefix: '/uk',
    searchInAllMonths: 'Шукати в усіх місяцях',
    clearSearch: 'Очистити пошук',
    clearFilters: 'Очистити фільтри',
  },
];

const getSearchField = (page: Page): Locator =>
  page.getByRole('searchbox', { name: 'Search transactions by note' });

const getQuery = (page: Page): Record<string, string> =>
  Object.fromEntries(new URL(page.url()).searchParams);

test.describe('transactions: a search goes on in all months', () => {
  test('with the keyboard alone, and returns to the month from before', async ({ page }) => {
    await importSampleTransactions(page);
    await addExpensesInTwoMonths(page);
    await openSampleTransactionList(page);
    await getSearchField(page).fill('honey');
    await expect(page.getByText('No transactions match your search')).toBeVisible();

    await pressTabUntilFocused(
      page,
      page.getByRole('link', { name: SEARCH_IN_ALL_MONTHS }),
      TAB_COUNT_LIMIT,
    );
    await page.keyboard.press('Enter');

    await expect(getAmountList(page)).toHaveText([JANUARY_AMOUNT]);
    await expectAllMonths(page);
    await expect(getSearchField(page)).toHaveValue('honey');

    await returnToSamplePeriod(page);
    await expect(page.getByText('No transactions match your search')).toBeVisible();
    await expect(getSearchField(page)).toHaveValue('honey');
    expect(getQuery(page)).toEqual({
      period: SAMPLE_PERIOD,
      sortBy: 'date',
      sortOrder: 'desc',
      search: 'honey',
    });
  });

  test('with the type, the category and the sort', async ({ page }) => {
    await importSampleTransactions(page);
    await addExpensesInTwoMonths(page);
    await openSampleTransactionList(page);
    await page.getByRole('combobox', { name: 'Filter by type' }).click();
    await page.getByRole('option', { name: 'Expense' }).click();
    await expect(page).toHaveURL(/type=expense/);
    await page.getByRole('button', { name: 'All categories' }).click();
    await page
      .getByRole('listbox', { name: 'All categories' })
      .getByRole('option', { name: 'Groceries' })
      .click();
    await page
      .getByRole('listbox', { name: 'Groceries' })
      .getByRole('option', { name: 'Market' })
      .click();
    await expect(page).toHaveURL(/categoryId=/);
    await page.getByRole('combobox', { name: 'Sort by' }).click();
    await page.getByRole('option', { name: 'Amount' }).click();
    await expect(page).toHaveURL(/sortBy=amount/);
    await page.getByRole('combobox', { name: 'Sort order' }).click();
    await page.getByRole('option', { name: 'Ascending' }).click();
    await expect(page).toHaveURL(/sortOrder=asc/);
    await getSearchField(page).fill('honey');
    await expect(page).toHaveURL(/search=honey/);
    const monthQuery = getQuery(page);
    expect(monthQuery).toEqual({
      period: SAMPLE_PERIOD,
      type: 'expense',
      categoryId: expect.stringMatching(/./),
      sortBy: 'amount',
      sortOrder: 'asc',
      search: 'honey',
    });

    await page.getByRole('link', { name: SEARCH_IN_ALL_MONTHS }).click();

    await expect(getAmountList(page)).toHaveText([JANUARY_AMOUNT]);
    await expectAllMonths(page);
    expect(getQuery(page)).toEqual({ ...monthQuery, allMonths: 'true' });

    await returnToSamplePeriod(page);
    await expect(page.getByText('No transactions match your search')).toBeVisible();
    expect(getQuery(page)).toEqual(monthQuery);
  });

  for (const text of EMPTY_RESULT_TEXT_LIST) {
    for (const { clearName, query } of [
      { clearName: text.clearSearch, query: 'search=honey' },
      { clearName: text.clearFilters, query: 'type=income' },
    ]) {
      test(`has both links whole at ${NARROW_PHONE_VIEWPORT.width} px in ${text.language} for ${query}`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize(NARROW_PHONE_VIEWPORT);
        await page.goto(`${text.prefix}/transactions?period=${SAMPLE_PERIOD}&${query}`);
        const clear = page.getByRole('link', { name: clearName, exact: true });
        const searchInAllMonths = page.getByRole('link', {
          name: text.searchInAllMonths,
          exact: true,
        });
        await expect(searchInAllMonths).toBeVisible();
        await page.evaluate(async () => document.fonts.ready);

        await testInfo.attach('empty-result', {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        });
        await expectWholeInside(clear, NARROW_PHONE_VIEWPORT.width);
        await expectWholeInside(searchInAllMonths, NARROW_PHONE_VIEWPORT.width);
        expect(await checkIsOverlapping(clear, searchInAllMonths)).toBe(false);
        expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
      });
    }
  }
});

const DECEMBER_2024_AMOUNT = 'UAH 900.00';
const DECEMBER_2023_AMOUNT = 'UAH 500.00';
const DECEMBER_2024_DATE = 'Dec 31, 2024';
const DECEMBER_2023_DATE = 'Dec 31, 2023';
const DATE_PATTERN = /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/;
const ROW_ACTION_COUNT = 3;
const LONG_ROW: ImportRow = {
  Date: '12/31/2024 09:00:00',
  Category: 'Groceries',
  Subcategory: 'Market',
  Type: 'Expense',
  Amount: '12345.67',
  Currency: 'UAH',
};
const LONG_ROW_AMOUNT = 'UAH 12,345.67';
const LONG_ROW_NOTE = 'Food for the whole family dinner';
const ROW_TEXT_LIST = [
  {
    language: 'English',
    prefix: '',
    amount: LONG_ROW_AMOUNT,
    date: DECEMBER_2024_DATE,
    type: 'Expense',
  },
  {
    language: 'Ukrainian',
    prefix: '/uk',
    amount: '12 345,67 ₴',
    date: '31 груд. 2024 р.',
    type: 'Витрата',
  },
];

const getRowList = (page: Page): Locator => page.getByRole('main').getByRole('listitem');

const getRowDateList = (page: Page): Locator => getRowList(page).getByText(DATE_PATTERN);

test.describe('transactions: the dates of the rows', () => {
  test('are in every row of all months sorted by amount, and in no other list', async ({
    page,
  }) => {
    await importRows(page, [
      buildIncomeRow('12/31/2024', '900.00'),
      buildIncomeRow('12/31/2023', '500.00'),
    ]);
    await page.goto('/transactions?period=2024-12&sortBy=amount');
    await expect(getAmountList(page)).toHaveText([DECEMBER_2024_AMOUNT]);
    await expect(getRowDateList(page)).toHaveCount(NONE);

    await getAllMonthsSwitch(page).click();
    await expect(getAmountList(page)).toHaveText([DECEMBER_2024_AMOUNT, DECEMBER_2023_AMOUNT]);
    await expect(getRowDateList(page)).toHaveText([DECEMBER_2024_DATE, DECEMBER_2023_DATE]);
    await expect(getRowByAmount(page, DECEMBER_2024_AMOUNT)).toContainText(DECEMBER_2024_DATE);
    await expect(getRowByAmount(page, DECEMBER_2023_AMOUNT)).toContainText(DECEMBER_2023_DATE);

    await page.getByRole('combobox', { name: 'Sort order' }).click();
    await page.getByRole('option', { name: 'Ascending' }).click();
    await expect(getAmountList(page)).toHaveText([DECEMBER_2023_AMOUNT, DECEMBER_2024_AMOUNT]);
    await expect(getRowByAmount(page, DECEMBER_2024_AMOUNT)).toContainText(DECEMBER_2024_DATE);
    await expect(getRowByAmount(page, DECEMBER_2023_AMOUNT)).toContainText(DECEMBER_2023_DATE);

    await page.getByRole('combobox', { name: 'Sort by' }).click();
    await page.getByRole('option', { name: 'Date' }).click();
    await expect(getRowDateList(page)).toHaveCount(NONE);
    await expect(page.getByRole('main').getByText(DATE_PATTERN)).toHaveText([
      DECEMBER_2023_DATE,
      DECEMBER_2024_DATE,
    ]);
  });

  for (const text of ROW_TEXT_LIST) {
    test(`are whole and cover nothing at ${NARROW_PHONE_VIEWPORT.width} px in ${text.language}`, async ({
      page,
    }, testInfo) => {
      await importRows(page, [LONG_ROW, buildIncomeRow('12/31/2023', '500.00')]);
      await page.goto('/transactions?period=2024-12');
      await editNote(page, getRowByAmount(page, LONG_ROW_AMOUNT), LONG_ROW_NOTE);
      await expect(getRowByAmount(page, LONG_ROW_AMOUNT)).toContainText(LONG_ROW_NOTE);
      await page.setViewportSize(NARROW_PHONE_VIEWPORT);
      await page.goto(`${text.prefix}/transactions?period=2024-12&allMonths=true&sortBy=amount`);
      const row = getRowList(page).filter({ hasText: LONG_ROW_NOTE });
      const date = row.getByText(text.date, { exact: true });
      const actionList = row.getByRole('link').or(row.getByRole('button'));
      await expect(date).toBeVisible();
      await expect(actionList).toHaveCount(ROW_ACTION_COUNT);
      await page.evaluate(async () => document.fonts.ready);

      await testInfo.attach('row-dates', {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      });
      expect(await checkIsInside(date, row)).toBe(true);
      expect(await checkHasSideOverflow(date)).toBe(false);
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
      const otherPartList = [
        row.getByText(text.amount, { exact: true }),
        row.getByText(text.type, { exact: true }),
        row.getByText('Groceries / Market', { exact: true }),
        row.getByText(LONG_ROW_NOTE, { exact: true }),
        row.getByRole('checkbox'),
        ...(await actionList.all()),
      ];
      const overlapList = await Promise.all(
        otherPartList.map(async (part) => checkIsOverlapping(date, part)),
      );
      expect(overlapList).toEqual(otherPartList.map(() => false));
    });
  }
});
