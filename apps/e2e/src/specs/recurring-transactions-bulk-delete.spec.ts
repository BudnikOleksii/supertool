import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest } from '../support/account-test';
import { checkHasSideOverflow } from '../support/element-box';
import { loseConnection } from '../support/lost-connection';
import {
  addRuleOfToday,
  createRuleOfToday,
  getRowList,
  LIST_PATH,
  openTransactionsOf,
} from '../support/recurring-transactions';

const NONE = 0;
const WHOLE = 1;
const ONE = 1;
const BOTH = 2;
const CREATED_TRANSACTION_COUNT = 3;
const FIRST_AMOUNT = '10.00';
const SECOND_AMOUNT = '20.00';
const KEPT_AMOUNT = '30.00';
const EMPTY_LIST_TEXT = 'No recurring transactions yet';
const CONFIRMATION_TEXT =
  'Delete 2 recurring transactions? The transactions already created stay. This action cannot be undone.';
const CONNECTION_LOST_TEXT = 'Something went wrong. Please try again.';
const PARTIAL_TEXT = 'Deleted 1 recurring transaction. Not deleted, because no longer there: 1.';

const getCheckbox = (page: Page, amount: string): Locator =>
  getRowList(page)
    .filter({ hasText: amount })
    .getByRole('checkbox', { name: 'Select recurring transaction' });

const getBar = (page: Page, count: number): Locator =>
  page.getByRole('region', { name: `${String(count)} selected` });

const openConfirmation = async (page: Page): Promise<Locator> => {
  await getBar(page, BOTH).getByRole('button', { name: 'Delete' }).press('Enter');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(CONFIRMATION_TEXT);
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  return dialog;
};

const cancelWithKeyboard = async (page: Page): Promise<void> => {
  const dialog = await openConfirmation(page);
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(NONE);
  await expect(getCheckbox(page, FIRST_AMOUNT)).toBeChecked();
  await expect(getCheckbox(page, SECOND_AMOUNT)).toBeChecked();
  await expect(getCheckbox(page, KEPT_AMOUNT)).not.toBeChecked();
};

const confirmWithKeyboard = async (page: Page): Promise<void> => {
  const dialog = await openConfirmation(page);
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(NONE);
};

const deleteInAnotherTab = async (page: Page, amount: string): Promise<void> => {
  const otherTab = await page.context().newPage();
  await otherTab.goto(LIST_PATH);
  await getRowList(otherTab)
    .filter({ hasText: amount })
    .getByRole('button', { name: 'Delete' })
    .click();
  await otherTab.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(getRowList(otherTab)).toHaveText([new RegExp(SECOND_AMOUNT, 'u')]);
  await otherTab.close();
};

accountTest.describe('recurring transactions: the bulk delete', () => {
  accountTest('deletes two of three rules with the keyboard alone', async ({ page }) => {
    const today = await createRuleOfToday(page, FIRST_AMOUNT);
    await addRuleOfToday(page, SECOND_AMOUNT);
    await addRuleOfToday(page, KEPT_AMOUNT);
    await page.goto(`${LIST_PATH}?status=active`);

    await getCheckbox(page, FIRST_AMOUNT).press('Space');
    await getCheckbox(page, SECOND_AMOUNT).press('Space');
    await cancelWithKeyboard(page);
    await confirmWithKeyboard(page);

    await expect(getRowList(page)).toHaveText([new RegExp(KEPT_AMOUNT, 'u')]);
    await expect(getCheckbox(page, KEPT_AMOUNT)).not.toBeChecked();
    await expect(page.getByRole('region', { name: /selected$/u })).toHaveCount(NONE);
    await expect(page).toHaveURL(/\/transactions\/recurring\?status=active$/u);

    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(CREATED_TRANSACTION_COUNT);
  });

  accountTest('keeps the dialog and its focus when the connection is lost', async ({ page }) => {
    await createRuleOfToday(page, FIRST_AMOUNT);
    await addRuleOfToday(page, SECOND_AMOUNT);
    await getCheckbox(page, FIRST_AMOUNT).press('Space');
    await getCheckbox(page, SECOND_AMOUNT).press('Space');
    await loseConnection(page);

    const dialog = await openConfirmation(page);
    const confirmButton = dialog.getByRole('button', { name: 'Delete' });
    await confirmButton.press('Enter');

    await expect(dialog.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(confirmButton).toBeFocused();
  });

  accountTest('says on a phone which rules were gone, above the empty list', async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await createRuleOfToday(page, FIRST_AMOUNT);
    await addRuleOfToday(page, SECOND_AMOUNT);
    await getCheckbox(page, FIRST_AMOUNT).click();
    await getBar(page, ONE).getByRole('button', { name: 'Select all' }).click();
    await deleteInAnotherTab(page, FIRST_AMOUNT);

    const dialog = await openConfirmation(page);
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
    await expect(dialog).toHaveCount(NONE);
    const message = page.getByRole('main').getByRole('alert');
    await expect(message).toHaveText(PARTIAL_TEXT);
    await expect(message).toBeInViewport({ ratio: WHOLE });
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
  });
});
