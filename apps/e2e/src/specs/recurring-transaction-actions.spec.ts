import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside } from '../support/element-box';
import { loseConnection, restoreConnection } from '../support/lost-connection';
import {
  createRuleOfToday,
  getRowList,
  LIST_PATH,
  openTransactionsOf,
} from '../support/recurring-transactions';

const AMOUNT = '1500.00';
const AMOUNT_TEXT = 'UAH 1,500.00';
const NONE = 0;
const ONE_ROW = 1;
const NEXT_DATE_TEXT = /^Next date: /;
const NO_MATCHES_TEXT = 'No recurring transaction has this status';
const NOT_FOUND_TEXT = 'This recurring transaction no longer exists.';
const CONNECTION_LOST_TEXT = 'Something went wrong. Please try again.';
const RELOAD_MARK = 'data-not-reloaded';

const getAction = (scope: Locator, name: string): Locator => scope.getByRole('button', { name });

const getStatus = (row: Locator, status: string): Locator => row.getByText(status, { exact: true });

const readNextDate = async (row: Locator): Promise<string> => {
  const text = await row.getByText(NEXT_DATE_TEXT).textContent();

  return text ?? '';
};

const expectPausedRow = async (row: Locator): Promise<void> => {
  await expect(getStatus(row, 'Paused')).toBeVisible();
  await expect(row.getByText(NEXT_DATE_TEXT)).toHaveCount(NONE);
  await expect(getAction(row, 'Resume')).toBeVisible();
  await expect(getAction(row, 'Pause')).toHaveCount(NONE);
};

const expectActiveRow = async (row: Locator, nextDate: string): Promise<void> => {
  await expect(getStatus(row, 'Active')).toBeVisible();
  await expect(row.getByText(nextDate, { exact: true })).toBeVisible();
  await expect(getAction(row, 'Pause')).toBeVisible();
  await expect(getAction(row, 'Resume')).toHaveCount(NONE);
};

const pauseInFilteredList = async (page: Page): Promise<string> => {
  await page.goto(`${LIST_PATH}?status=active`);
  const nextDate = await readNextDate(getRowList(page));
  await getAction(getRowList(page), 'Pause').click();
  await expect(page.getByText(NO_MATCHES_TEXT)).toBeVisible();
  await expect(page).toHaveURL(/\/transactions\/recurring\?status=active$/);

  return nextDate;
};

const resumeAndPauseWithoutReload = async (page: Page, nextDate: string): Promise<void> => {
  await page.goto(LIST_PATH);
  const row = getRowList(page);
  await expectPausedRow(row);
  await page.locator('html').evaluate((html, mark) => {
    html.setAttribute(mark, '');
  }, RELOAD_MARK);

  await getAction(row, 'Resume').press('Enter');
  await expectActiveRow(row, nextDate);
  await expect(getAction(row, 'Pause')).toBeFocused();

  await getAction(row, 'Pause').click();
  await expectPausedRow(row);
  await expect(page.locator('html')).toHaveAttribute(RELOAD_MARK, '');
};

const deleteWithKeyboard = async (page: Page): Promise<void> => {
  await page.goto(`${LIST_PATH}?status=paused`);
  const deleteButton = getAction(getRowList(page), 'Delete');
  const dialog = page.getByRole('alertdialog');
  await deleteButton.press('Enter');
  await expect(dialog).toContainText(AMOUNT_TEXT);
  await expect(dialog).toContainText('monthly');
  await expect(getAction(dialog, 'Cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(NONE);
  await expect(getRowList(page)).toHaveCount(ONE_ROW);
  await expect(deleteButton).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(getAction(dialog, 'Cancel')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(getAction(dialog, 'Delete')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText(NO_MATCHES_TEXT)).toBeVisible();
  await expect(dialog).toHaveCount(NONE);
  await expect(getRowList(page)).toHaveCount(NONE);
  await expect(page).toHaveURL(/\/transactions\/recurring\?status=paused$/);
};

const deleteInAnotherTab = async (page: Page): Promise<void> => {
  const otherTab = await page.context().newPage();
  await otherTab.goto(LIST_PATH);
  await getAction(getRowList(otherTab), 'Delete').click();
  await getAction(otherTab.getByRole('alertdialog'), 'Delete').click();
  await expect(otherTab.getByText('No recurring transactions yet')).toBeVisible();
  await otherTab.close();
};

accountTest.describe('recurring transactions: the actions of a row', () => {
  accountTest('pauses, resumes and deletes a rule and keeps its transaction', async ({ page }) => {
    const today = await createRuleOfToday(page, AMOUNT);

    const nextDate = await pauseInFilteredList(page);
    await resumeAndPauseWithoutReload(page, nextDate);
    await deleteWithKeyboard(page);

    await page.goto(LIST_PATH);
    await expect(page.getByText('No recurring transactions yet')).toBeVisible();
    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText(AMOUNT_TEXT);
  });

  accountTest('says on a phone that the rule was deleted in another tab', async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await createRuleOfToday(page, AMOUNT);
    const row = getRowList(page);
    const nextDate = await readNextDate(row);
    await deleteInAnotherTab(page);

    await getAction(row, 'Pause').click();
    const message = row.getByRole('alert');
    await expect(message).toHaveText(NOT_FOUND_TEXT);
    await expectActiveRow(row, nextDate);
    expect(await checkIsInside(message, row)).toBe(true);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

    await getAction(row, 'Delete').click();
    const dialog = page.getByRole('alertdialog');
    await getAction(dialog, 'Delete').press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText(NOT_FOUND_TEXT);
    await expect(getAction(dialog, 'Delete')).toBeFocused();
    await expect(dialog).toBeVisible();
  });
});

accountTest.describe('recurring transactions: a lost connection', () => {
  accountTest('leaves the row active until the pause works', async ({ page }) => {
    await createRuleOfToday(page, AMOUNT);
    const row = getRowList(page);
    const nextDate = await readNextDate(row);
    await loseConnection(page);

    await getAction(row, 'Pause').click();
    await expect(row.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expectActiveRow(row, nextDate);

    await restoreConnection(page);
    await getAction(row, 'Pause').click();
    await expectPausedRow(row);
    await expect(row.getByRole('alert')).toHaveCount(NONE);
  });

  accountTest('leaves the confirmation open until the delete works', async ({ page }) => {
    await createRuleOfToday(page, AMOUNT);
    await loseConnection(page);

    await getAction(getRowList(page), 'Delete').click();
    const dialog = page.getByRole('alertdialog');
    await getAction(dialog, 'Delete').click();
    await expect(dialog.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(dialog).toContainText(AMOUNT_TEXT);

    await restoreConnection(page);
    await getAction(dialog, 'Delete').click();
    await expect(page.getByText('No recurring transactions yet')).toBeVisible();
    await expect(dialog).toHaveCount(NONE);
  });
});
