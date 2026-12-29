import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside } from '../support/element-box';
import {
  FINISHED_RULE_AMOUNT,
  FULL_RULE,
  LAST_ACTIVE_RULE_AMOUNT,
  PAUSED_RULE_AMOUNT,
  RHYTHM_LIST,
  RULE_CATEGORY,
} from '../support/operator-rules';
import { getRowList, LIST_PATH } from '../support/recurring-transactions';

const PAGE_SIZE = 50;
const ONE_ROW = 1;
const WHOLE = 1;
const SECOND_PAGE_ROW_COUNT = 3;
const PATH_BY_LOCALE = { en: LIST_PATH, uk: `/uk${LIST_PATH}` } as const;
const CATEGORY_LABEL = `${RULE_CATEGORY.parentName} / ${RULE_CATEGORY.name}`;

const EDIT_LINK_NAME = /^(?:Edit|Редагувати)$/;
const CHECKBOX_NAME = /^(?:Select recurring transaction|Вибрати регулярну транзакцію)$/;
const BAR_NAME = /^\d+ (?:selected|вибрано)$/;
const FULL_BAR_NAME = /^50 (?:selected|вибрано)$/;
const SELECT_ALL_NAME = /^(?:Select all|Вибрати всі)$/;
const BAR_BUTTON_NAME_LIST = [
  /^(?:Deselect all|Зняти вибір)$/,
  /^(?:Clear|Очистити)$/,
  /^(?:Delete|Видалити)$/,
];
const ACTION_BUTTON_NAME_LIST = [/^(?:Pause|Призупинити)$/, /^(?:Delete|Видалити)$/];

const FULL_ROW_TEXT_LIST_BY_PATH = {
  [PATH_BY_LOCALE.en]: [
    'UAH 1,234.56',
    'Expense',
    'Active',
    CATEGORY_LABEL,
    FULL_RULE.note,
    'every 2 weeks',
    'Next date: Jan 1, 2099',
    'Ends: Dec 31, 2099',
  ],
  [PATH_BY_LOCALE.uk]: [
    /^1\s234,56\s₴$/,
    'Витрата',
    'Активна',
    CATEGORY_LABEL,
    FULL_RULE.note,
    'кожні 2 тижні',
    /^Наступна дата: 1 січ\. 2099/,
    /^Завершується: 31 груд\. 2099/,
  ],
};

const chooseStatus = async (page: Page, status: string): Promise<void> => {
  await page.getByRole('combobox', { name: 'Filter by status' }).click();
  await page.getByRole('option', { name: status }).click();
};

test.describe('recurring transactions: the list', () => {
  test('opens from the sidebar, and only its entry is the current page', async ({ page }) => {
    await page.goto('/dashboard');
    const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
    await navigation.getByRole('button', { name: 'Transactions' }).click();
    await navigation.getByRole('link', { name: 'Recurring' }).click();

    await expect(page).toHaveURL(/\/transactions\/recurring$/);
    await expect(page.locator('[aria-current="page"]')).toHaveText(['Recurring']);
    await expect(getRowList(page)).toHaveCount(PAGE_SIZE);
  });

  for (const [path, textList] of Object.entries(FULL_ROW_TEXT_LIST_BY_PATH)) {
    test(`shows every value of the nearest rule on ${path}`, async ({ page }) => {
      await page.goto(path);
      const firstRow = getRowList(page).first();

      await expect(getRowList(page)).toHaveCount(PAGE_SIZE);
      await Promise.all(textList.map((text) => expect(firstRow.getByText(text)).toBeVisible()));
    });

    test(`fits a phone on ${path}`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto(path);
      const firstRow = getRowList(page).first();
      await expect(firstRow).toBeVisible();

      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
      const valueList = [
        firstRow.getByRole('checkbox', { name: CHECKBOX_NAME }),
        ...textList.map((text) => firstRow.getByText(text)),
        firstRow.getByRole('link', { name: EDIT_LINK_NAME }),
        ...ACTION_BUTTON_NAME_LIST.map((name) => firstRow.getByRole('button', { name })),
      ];
      const isInsideList = await Promise.all(
        valueList.map((value) => checkIsInside(value, firstRow)),
      );
      expect(isInsideList).toEqual(valueList.map(() => true));
    });

    test(`fits a phone with every row selected on ${path}`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto(path);
      const checkboxList = getRowList(page).getByRole('checkbox', { name: CHECKBOX_NAME });
      await checkboxList.first().click();
      const bar = page.getByRole('region', { name: BAR_NAME });
      await bar.getByRole('button', { name: SELECT_ALL_NAME }).click();

      await expect(bar).toHaveAccessibleName(FULL_BAR_NAME);
      await expect(bar).toBeInViewport({ ratio: WHOLE });
      await Promise.all(
        BAR_BUTTON_NAME_LIST.map((name) =>
          expect(bar.getByRole('button', { name })).toBeInViewport({ ratio: WHOLE }),
        ),
      );
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    });
  }

  for (const locale of ['en', 'uk'] as const) {
    test(`has the right form of every interval in ${locale}`, async ({ page }) => {
      await page.goto(PATH_BY_LOCALE[locale]);
      const rowList = getRowList(page);

      await expect(rowList).toHaveCount(PAGE_SIZE);
      await Promise.all(
        RHYTHM_LIST.map(({ text }, index) =>
          expect(
            rowList.nth(index + ONE_ROW).getByText(text[locale], { exact: true }),
          ).toBeVisible(),
        ),
      );
    });
  }

  test('goes to the next page, where paused and finished rules have no next date', async ({
    page,
  }) => {
    await page.goto(LIST_PATH);
    await page.getByRole('button', { name: 'Next page' }).click();

    await expect(page).toHaveURL(/\/transactions\/recurring\?page=2$/);
    const rowList = getRowList(page);
    await expect(rowList).toHaveCount(SECOND_PAGE_ROW_COUNT);
    await expect(rowList.first()).toContainText(`UAH ${LAST_ACTIVE_RULE_AMOUNT}`);
    await expect(rowList.first()).toContainText('Next date: ');

    const pausedRow = rowList.filter({ hasText: PAUSED_RULE_AMOUNT });
    const finishedRow = rowList.filter({ hasText: FINISHED_RULE_AMOUNT });
    await expect(pausedRow).toContainText('Paused');
    await expect(pausedRow).not.toContainText('Next date');
    await expect(finishedRow).toContainText('Finished');
    await expect(finishedRow).not.toContainText('Next date');
  });

  test('leads from a page after the last one to the last page', async ({ page }) => {
    await page.goto(`${LIST_PATH}?page=9`);

    await expect(page).toHaveURL(/\/transactions\/recurring\?page=2$/);
    await expect(getRowList(page)).toHaveCount(SECOND_PAGE_ROW_COUNT);
  });

  test('filters by status from the first page on and keeps it after a reload', async ({ page }) => {
    await page.goto(`${LIST_PATH}?page=2`);
    await chooseStatus(page, 'Paused');

    await expect(page).toHaveURL(/\/transactions\/recurring\?status=paused$/);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText(PAUSED_RULE_AMOUNT);

    await page.reload();

    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText(PAUSED_RULE_AMOUNT);
    await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Paused');

    await chooseStatus(page, 'All statuses');

    await expect(page).toHaveURL(/\/transactions\/recurring$/);
    await expect(getRowList(page)).toHaveCount(PAGE_SIZE);
  });

  test('counts an unknown status as all', async ({ page }) => {
    await page.goto(`${LIST_PATH}?status=unknown`);

    await expect(getRowList(page)).toHaveCount(PAGE_SIZE);
    await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText(
      'All statuses',
    );
  });
});

accountTest(
  'recurring transactions: a new account sees why the list is empty',
  async ({ page }) => {
    await page.goto(LIST_PATH);
    await expect(page.getByText('No recurring transactions yet')).toBeVisible();

    await chooseStatus(page, 'Paused');

    await expect(page.getByText('No recurring transaction has this status')).toBeVisible();
    await expect(page.getByText('No recurring transactions yet')).toBeHidden();
  },
);
