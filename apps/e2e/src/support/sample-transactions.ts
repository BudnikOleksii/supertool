import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { UPLOAD_FILE_DIR } from '../constants/environment';

export const SAMPLE_FILE_NAME = 'sample-transactions.json';

export const SAMPLE_FILE_PATH = join(UPLOAD_FILE_DIR, SAMPLE_FILE_NAME);

export const SAMPLE_PERIOD = '2024-03';

export const SAMPLE_PERIOD_LABEL = 'March 2024';

export const SAMPLE_TRANSACTION_COUNT = 6;

export const SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING = [
  'UAH 750.75',
  'UAH 30.00',
  'UAH 5,000.00',
  'UAH 45.25',
  'UAH 80.00',
  'UAH 120.50',
];

export const SAMPLE_AMOUNT_LIST_BY_AMOUNT_ASCENDING = [
  'UAH 30.00',
  'UAH 45.25',
  'UAH 80.00',
  'UAH 120.50',
  'UAH 750.75',
  'UAH 5,000.00',
];

export const SAMPLE_INCOME_AMOUNT_LIST = ['UAH 750.75', 'UAH 5,000.00'];

export const SAMPLE_TRANSPORT_AMOUNT_LIST = ['UAH 30.00', 'UAH 45.25'];

export const readSampleRowList = (): unknown[] => {
  const rowList: unknown = JSON.parse(readFileSync(SAMPLE_FILE_PATH, 'utf8'));

  if (!Array.isArray(rowList)) {
    throw new TypeError(`${SAMPLE_FILE_NAME} holds no list of rows`);
  }

  return rowList;
};

export const uploadSampleFile = async (page: Page): Promise<void> => {
  await page.locator('input[type="file"]').setInputFiles(SAMPLE_FILE_PATH);
  await page.getByRole('button', { name: 'Preview import' }).click();
  await expect(page.getByText(`Total rows: ${SAMPLE_TRANSACTION_COUNT}`)).toBeVisible();
};

export const importSampleTransactions = async (page: Page): Promise<void> => {
  await page.goto('/transactions/import');
  await uploadSampleFile(page);
  await page
    .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
    .click();
  await expect(page.getByText(`Transactions imported: ${SAMPLE_TRANSACTION_COUNT}`)).toBeVisible();
};

export const openSampleTransactionList = async (page: Page): Promise<void> => {
  await page.goto(`/transactions?period=${SAMPLE_PERIOD}`);
  await expect(page.getByText(SAMPLE_PERIOD_LABEL)).toBeVisible();
};
