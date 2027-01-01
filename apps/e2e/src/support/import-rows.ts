import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

export interface ImportRow {
  Date: string;
  Category: string;
  Subcategory?: string;
  Type: string;
  Amount: string;
  Currency: string;
}

export const buildIncomeRow = (day: string, amount: string): ImportRow => ({
  Date: `${day} 09:00:00`,
  Category: 'Salary',
  Type: 'Income',
  Amount: amount,
  Currency: 'UAH',
});

export const importRows = async (page: Page, rowList: ImportRow[]): Promise<void> => {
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
