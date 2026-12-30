import type { Download, Page, TestInfo } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import { getInset } from '../support/element-box';
import { expectSmallSpaces } from '../support/small-space';

const DECEMBER_PERIOD = '2024-12';
const DECEMBER_TRANSACTION_COUNT = 120;
const CSV_HEADER_LINE_COUNT = 1;
const OPAQUE = '1';
const BYTE_ORDER_MARK = '\uFEFF';

const exportAs = async (page: Page, optionName: string): Promise<Download> => {
  const downloadPromise = page.waitForEvent('download');

  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: optionName }).click();

  return downloadPromise;
};

const readDownload = async (download: Download, testInfo: TestInfo): Promise<string> => {
  const path = testInfo.outputPath(download.suggestedFilename());

  await download.saveAs(path);

  return readFile(path, 'utf8');
};

test.describe('export', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/transactions?period=${DECEMBER_PERIOD}`);
  });

  test('downloads the month as CSV', async ({ page }, testInfo) => {
    const download = await exportAs(page, 'Export as CSV');
    const content = await readDownload(download, testInfo);
    const lineList = content.trim().split('\n');
    const [headerLine] = lineList;

    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    expect(content.startsWith(BYTE_ORDER_MARK)).toBe(true);
    expect(headerLine).toContain('Date');
    expect(headerLine).toContain('Amount');
    expect(lineList).toHaveLength(DECEMBER_TRANSACTION_COUNT + CSV_HEADER_LINE_COUNT);
  });

  test('downloads the month as JSON', async ({ page }, testInfo) => {
    const download = await exportAs(page, 'Export as JSON');
    const rowList: unknown = JSON.parse(await readDownload(download, testInfo));

    expect(download.suggestedFilename()).toMatch(/\.json$/);
    expect(rowList).toHaveLength(DECEMBER_TRANSACTION_COUNT);
  });

  test('gives the focus back to the button after an export with the keyboard', async ({ page }) => {
    const exportButton = page.getByRole('button', { name: 'Export' });
    await exportButton.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Export as CSV' })).toBeFocused();
    const downloadPromise = page.waitForEvent('download');

    await page.keyboard.press('Enter');
    await downloadPromise;

    await expect(exportButton).toBeFocused();
  });

  test('keeps 4 px between the border of the menu and its first item', async ({ page }) => {
    await page.getByRole('button', { name: 'Export' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toHaveCSS('opacity', OPAQUE);

    const { top, left } = await getInset(menu.getByRole('menuitem').first(), menu);

    expectSmallSpaces([top, left]);
  });

  test('exports only the rows that match the active filters', async ({ page }, testInfo) => {
    await page.getByRole('combobox', { name: 'Filter by type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    await expect(page).toHaveURL(/type=income/);
    const download = await exportAs(page, 'Export as JSON');
    const content = await readDownload(download, testInfo);

    expect(content).toContain('Income');
    expect(content).not.toContain('Expense');
  });
});
