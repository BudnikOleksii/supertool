import { expect } from '@playwright/test';
import { join } from 'node:path';

import { UPLOAD_FILE_DIR } from '../constants/environment';
import { accountTest as test } from '../support/account-test';
import {
  importSampleTransactions,
  SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING,
  SAMPLE_PERIOD,
  SAMPLE_TRANSACTION_COUNT,
  uploadSampleFile,
} from '../support/sample-transactions';

const INVALID_FILE_PATH = join(UPLOAD_FILE_DIR, 'invalid-transactions.json');
const UNSUPPORTED_FILE_PATH = join(UPLOAD_FILE_DIR, 'unsupported-file.txt');

const FOCUS_CHECK_TIMEOUT_MS = 100;
const NO_WAIT_MS = 0;
const TAB_THROUGH_TIMEOUT_MS = 10_000;

const LARGEST_FILE_SIZE_BYTES = 5_242_880;

const LARGEST_FILE = {
  name: 'largest.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify([
      {
        Date: '03/01/2024 09:00:00',
        Category: 'Salary',
        Type: 'Income',
        Amount: '10.25',
        Currency: 'UAH',
      },
    ]).padEnd(LARGEST_FILE_SIZE_BYTES),
  ),
};

test.describe('import', () => {
  test('previews a file, imports it and shows the imported transactions', async ({ page }) => {
    await page.goto('/transactions/import');
    await uploadSampleFile(page);

    await expect(page.getByText(`New rows: ${SAMPLE_TRANSACTION_COUNT}`)).toBeVisible();
    await expect(page.getByText('Duplicate rows: 0')).toBeVisible();
    await expect(page.getByText('Categories to create', { exact: true })).toBeVisible();

    await page
      .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
      .click();

    await expect(page.getByText('Import complete')).toBeVisible();
    await expect(
      page.getByText(`Transactions imported: ${SAMPLE_TRANSACTION_COUNT}`),
    ).toBeVisible();
    await expect(page.getByText('Duplicates skipped: 0')).toBeVisible();
    await expect(page.getByText('Categories created: 4')).toBeVisible();
    await expect(page.getByText('Subcategories created: 2')).toBeVisible();

    await page.getByRole('link', { name: 'View transactions' }).click();

    await expect(page).toHaveURL(/\/transactions/);
    await page.goto(`/transactions?period=${SAMPLE_PERIOD}`);
    await expect(
      page
        .getByRole('main')
        .getByRole('listitem')
        .getByText(/^UAH\s[\d,.]+$/),
    ).toHaveText(SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
  });

  test('reports every row as a duplicate when the same file is uploaded again', async ({
    page,
  }) => {
    await importSampleTransactions(page);

    await page.goto('/transactions/import');
    await uploadSampleFile(page);

    await expect(page.getByText('New rows: 0')).toBeVisible();
    await expect(page.getByText(`Duplicate rows: ${SAMPLE_TRANSACTION_COUNT}`)).toBeVisible();
  });

  test('lists row errors for an invalid file', async ({ page }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(INVALID_FILE_PATH);
    await page.getByRole('button', { name: 'Preview import' }).click();

    await expect(
      page.getByText(
        'The file could not be imported. Review the issues below, fix the file, and try again.',
      ),
    ).toBeVisible();
    await expect(page.getByText('"Type" must be "Expense" or "Income"')).toBeVisible();
  });

  test('rejects an unsupported file type', async ({ page }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(UNSUPPORTED_FILE_PATH);

    await expect(
      page.getByText('Unsupported file type. Only .json and .csv files are accepted.'),
    ).toBeVisible();
  });

  test('imports a file of the largest accepted size', async ({ page }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(LARGEST_FILE);

    await expect(page.getByText('5.2 MB', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Preview import' }).click();
    await page.getByRole('button', { name: 'Import 1 transaction' }).click();

    await expect(page.getByText('Transactions imported: 1')).toBeVisible();
  });

  test('lets the keyboard reach the file field', async ({ page }) => {
    await page.goto('/transactions/import');

    const fileField = page.getByLabel('Upload file');

    await expect(async () => {
      await page.keyboard.press('Tab');
      await expect(fileField).toBeFocused({ timeout: FOCUS_CHECK_TIMEOUT_MS });
    }).toPass({ intervals: [NO_WAIT_MS], timeout: TAB_THROUGH_TIMEOUT_MS });
  });
});
