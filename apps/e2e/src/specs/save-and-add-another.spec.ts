import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TransactionDraft } from '../support/fill-expense';

import { DESKTOP_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside } from '../support/element-box';
import { fillExpense } from '../support/fill-expense';
import {
  chooseLongCategory,
  createLongCategory,
  LONG_CATEGORY_BY_KIND,
} from '../support/long-category';
import { failToSave, loseConnection, restoreConnection } from '../support/lost-connection';
import { openFromMenu, openFromTransactionsMenu } from '../support/menu';
import {
  importSampleTransactions,
  openSampleTransactionList,
  SAMPLE_PERIOD,
} from '../support/sample-transactions';
import { clickWithPressTime, countSaves, getFieldMessageList } from '../support/save-click';

const ADD_ANOTHER = 'Save and add another';
const ADD = 'Add transaction';
const DATE_START = 0;
const DATE_LENGTH = 'YYYY-MM-DD'.length;
const ONE_DAY_MS = 86_400_000;
const WHOLE = 1;
const NONE = 0;
const ONCE = 1;
const TWICE = 2;
const AMOUNT_ERROR_TEXT = 'Enter a positive amount with up to two decimals.';
const CATEGORY_ERROR_TEXT = 'Choose a category.';
const DATE_ERROR_TEXT = 'Enter a date from January 2000 to December of next year.';
const SMALL_PHONE_VIEWPORT = { width: 360, height: 640 };
const VIEWPORT_LIST = [SMALL_PHONE_VIEWPORT, { width: 768, height: 1024 }, DESKTOP_VIEWPORT];

const MARCH_DRAFT = {
  amount: '64.00',
  category: 'Groceries',
  subcategory: 'Market',
  date: '2024-03-08',
  note: 'Honey',
} satisfies TransactionDraft;

const LANGUAGE_LIST = [
  {
    language: 'English',
    path: '/transactions/new',
    amount: 'Amount',
    category: 'Category',
    buttonNameList: [ADD_ANOTHER, ADD],
    cancel: 'Cancel',
    done: 'Done',
    addAnother: ADD_ANOTHER,
    savedStart: 'Saved: UAH 250.00, ',
  },
  {
    language: 'Ukrainian',
    path: '/uk/transactions/new',
    amount: 'Сума',
    category: 'Категорія',
    buttonNameList: ['Зберегти й додати ще', 'Додати транзакцію'],
    cancel: 'Скасувати',
    done: 'Готово',
    addAnother: 'Зберегти й додати ще',
    savedStart: 'Збережено: 250,00 ₴, ',
  },
];

const getDate = (daysAgo: number): string =>
  new Date(Date.now() - daysAgo * ONE_DAY_MS).toISOString().slice(DATE_START, DATE_LENGTH);

const getToday = (): string => getDate(NONE);

const getYesterday = (): string => getDate(ONCE);

const formatDate = (date: string): string =>
  new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date));

const getMessage = (page: Page): Locator => page.getByRole('main').getByRole('status');

const getRow = (page: Page, text: string): Locator =>
  page.getByRole('main').getByRole('listitem').filter({ hasText: text });

const openNewForm = async (page: Page): Promise<void> => {
  await page.goto('/transactions/new');
  await expect(page.getByLabel('Date')).toHaveValue(getToday());
};

const saveAndStay = async (page: Page, savedText: string): Promise<void> => {
  await clickWithPressTime(page, ADD_ANOTHER);
  await expect(getMessage(page)).toHaveText(savedText);
};

const expectEmptyForm = async (page: Page, date: string): Promise<void> => {
  await expect(page.getByLabel('Amount')).toHaveValue('');
  await expect(page.getByLabel('Amount')).toBeFocused();
  await expect(page.getByRole('combobox', { name: 'Category, Select a category' })).toBeVisible();
  await expect(page.getByLabel('Note')).toHaveValue('');
  await expect(page.getByLabel('Date')).toHaveValue(date);
  await expect(getFieldMessageList(page)).toHaveCount(NONE);
};

const fillMarchAndStay = async (page: Page): Promise<void> => {
  await fillExpense(page, MARCH_DRAFT);
  await saveAndStay(page, 'Saved: UAH 64.00, Groceries / Market, Mar 8, 2024');
};

const expectWholeButton = async (page: Page, button: Locator): Promise<void> => {
  await expect(button).toBeVisible();
  expect(await checkHasSideOverflow(button)).toBe(false);
  expect(await checkIsInside(button, page.locator('form'))).toBe(true);
};

const expectWholeButtons = async (page: Page, buttonList: Locator[]): Promise<void> => {
  await Promise.all(buttonList.map((button) => expectWholeButton(page, button)));
  expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
};

test.describe('save and add another', () => {
  test.beforeEach(async ({ page }) => {
    await importSampleTransactions(page);
  });

  test('records three transactions of yesterday and sets the date once', async ({ page }) => {
    const yesterday = getYesterday();
    await page.goto('/transactions');
    await page.getByRole('main').getByRole('link', { name: ADD }).first().click();
    await fillExpense(page, { ...MARCH_DRAFT, amount: '11.00', date: yesterday });
    await saveAndStay(page, `Saved: UAH 11.00, Groceries / Market, ${formatDate(yesterday)}`);
    await expectEmptyForm(page, yesterday);

    await fillExpense(page, { ...MARCH_DRAFT, amount: '12.00', date: undefined });
    await saveAndStay(page, `Saved: UAH 12.00, Groceries / Market, ${formatDate(yesterday)}`);
    await expectEmptyForm(page, yesterday);

    await fillExpense(page, { ...MARCH_DRAFT, amount: '13.00', date: undefined });
    await clickWithPressTime(page, ADD);

    await expect(page).toHaveURL(/\/transactions\?/);
    const day = page.locator('section').filter({ hasText: formatDate(yesterday) });
    await expect(day.getByRole('listitem')).toHaveCount(['11.00', '12.00', '13.00'].length);
    await Promise.all(
      ['UAH 11.00', 'UAH 12.00', 'UAH 13.00'].map((amount) =>
        expect(day.getByRole('listitem').filter({ hasText: amount })).toHaveCount(ONCE),
      ),
    );
  });

  test('shows the saved transaction after "Done", and starts again with today', async ({
    page,
  }) => {
    await openSampleTransactionList(page);
    await page.getByRole('main').getByRole('link', { name: ADD }).click();
    await fillMarchAndStay(page);
    await clickWithPressTime(page, 'Done');
    await expect(page).toHaveURL(new RegExp(`/transactions\\?period=${SAMPLE_PERIOD}`));
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);

    await openFromMenu(page, 'Dashboard');
    await page.getByRole('main').getByRole('link', { name: ADD }).click();
    await expect(page.getByLabel('Date')).toHaveValue(getToday());
    await expect(page.getByRole('button', { name: ADD_ANOTHER })).toBeVisible();
  });

  test('saves a copy, and fills it in again after a reload', async ({ page }) => {
    await openSampleTransactionList(page);
    await getRow(page, 'UAH 45.25').getByRole('link', { name: 'Duplicate' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await page.getByLabel('Date').fill(MARCH_DRAFT.date);
    await clickWithPressTime(page, ADD_ANOTHER);
    await expect(getMessage(page)).toContainText('Saved: UAH 45.25, ');
    await expectEmptyForm(page, MARCH_DRAFT.date);

    await page.reload();
    await expect(page.getByLabel('Amount')).toHaveValue('45.25');
    await expect(page.getByLabel('Date')).toHaveValue(getToday());

    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(new RegExp(`period=${SAMPLE_PERIOD}`));
    await expect(getRow(page, 'UAH 45.25')).toHaveCount(TWICE);
  });

  for (const label of ['Amount', 'Note']) {
    test(`opens the list with Enter in the ${label}, also after an earlier save`, async ({
      page,
    }) => {
      await openNewForm(page);
      await fillExpense(page, MARCH_DRAFT);
      await page.getByLabel(label).press('Enter');
      await expect(page).toHaveURL(new RegExp(`/transactions\\?period=${SAMPLE_PERIOD}`));
      await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);

      await openNewForm(page);
      await fillMarchAndStay(page);
      await fillExpense(page, { ...MARCH_DRAFT, amount: '65.00' });
      await page.getByLabel(label).press('Enter');
      await expect(page).toHaveURL(new RegExp(`/transactions\\?period=${SAMPLE_PERIOD}`));
      await expect(getRow(page, 'UAH 65.00')).toHaveCount(ONCE);
    });
  }

  test('removes the message and sends nothing with Enter in the empty amount', async ({ page }) => {
    await openNewForm(page);
    await fillMarchAndStay(page);
    const saveCounter = await countSaves(page);

    await page.getByLabel('Amount').press('Enter');

    await expect(getFieldMessageList(page)).toHaveText([AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT]);
    await expect(getMessage(page)).toBeEmpty();
    await expect(page).toHaveURL(/\/transactions\/new$/);
    saveCounter.expectNoRequest();
  });

  for (const { label, value, messageList } of [
    { label: 'Amount', value: '0', messageList: [AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT] },
    {
      label: 'Date',
      value: '2205-03-25',
      messageList: [AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT, DATE_ERROR_TEXT],
    },
  ]) {
    test(`counts one click with a wrong value in the ${label}`, async ({ page }) => {
      await openNewForm(page);
      await page.getByLabel(label).fill(value);
      const saveCounter = await countSaves(page);

      await clickWithPressTime(page, ADD_ANOTHER);

      await expect(getFieldMessageList(page)).toHaveText(messageList);
      await expect(page.getByLabel('Amount')).toBeFocused();
      saveCounter.expectNoRequest();
    });
  }

  test('counts one click after a corrected amount', async ({ page }) => {
    await openNewForm(page);
    await fillExpense(page, MARCH_DRAFT);
    await page.getByLabel('Amount').fill('0');
    await page.getByLabel('Note').focus();
    await expect(getFieldMessageList(page)).toHaveText([AMOUNT_ERROR_TEXT]);
    await page.getByLabel('Amount').fill('64.00');
    const saveCounter = await countSaves(page);

    await saveAndStay(page, 'Saved: UAH 64.00, Groceries / Market, Mar 8, 2024');

    saveCounter.expectOneRequest();
  });

  test('saves once with a double click', async ({ page }) => {
    await openNewForm(page);
    await fillExpense(page, MARCH_DRAFT);
    const saveCounter = await countSaves(page);

    await page.getByRole('button', { name: ADD_ANOTHER }).dblclick();

    await expect(page.getByLabel('Amount')).toHaveValue('');
    await expect(page.getByRole('button', { name: ADD_ANOTHER })).toBeEnabled();
    saveCounter.expectOneRequest();
  });

  test('keeps the values of a save without a connection, and the earlier transaction', async ({
    page,
  }) => {
    await openSampleTransactionList(page);
    await page.getByRole('main').getByRole('link', { name: ADD }).click();
    await fillMarchAndStay(page);
    await fillExpense(page, { ...MARCH_DRAFT, amount: '65.00', note: 'typed note' });

    await loseConnection(page);
    await failToSave(page, ADD_ANOTHER);
    await expect(getMessage(page)).toBeEmpty();
    await expect(page.getByLabel('Amount')).toHaveValue('65.00');
    await expect(
      page.getByRole('combobox', { name: 'Category, Groceries / Market' }),
    ).toBeVisible();
    await expect(page.getByLabel('Date')).toHaveValue(MARCH_DRAFT.date);
    await expect(page.getByLabel('Note')).toHaveValue('typed note');

    await restoreConnection(page);
    await clickWithPressTime(page, 'Done');
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    await expect(getRow(page, 'UAH 65.00')).toHaveCount(NONE);
  });

  test('is in every view that was open before, without a reload', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await openFromTransactionsMenu(page, 'By category');
    await expect(page.getByRole('heading', { level: 1, name: 'By category' })).toBeVisible();
    await openFromTransactionsMenu(page, 'By date');
    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: ADD }).first().click();
    await fillExpense(page, { ...MARCH_DRAFT, date: getToday() });
    await saveAndStay(page, `Saved: UAH 64.00, Groceries / Market, ${formatDate(getToday())}`);

    await page.goBack();
    await expect(getRow(page, 'UAH 64.00')).toHaveCount(ONCE);
    await openFromTransactionsMenu(page, 'By category');
    await expect(page.getByRole('heading', { level: 1, name: 'By category' })).toBeVisible();
    await expect(
      page.locator('[data-slot="accordion-item"]').filter({ hasText: 'Groceries' }),
    ).toContainText('UAH 64.00');
    await openFromMenu(page, 'Dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(getRow(page, 'UAH 64.00').filter({ hasText: 'Market' })).toHaveCount(ONCE);
  });

  for (const { language, path, amount, category, addAnother, savedStart } of LANGUAGE_LIST) {
    test(`shows the message and the amount on a small phone in ${language}`, async ({ page }) => {
      await page.setViewportSize(SMALL_PHONE_VIEWPORT);
      await page.goto(path);
      await page.getByLabel(amount).fill('250');
      await chooseLongCategory(page, {
        trigger: page.getByRole('combobox', { name: category }),
        listName: category,
        category: { main: 'Groceries', sub: 'Market' },
      });

      await clickWithPressTime(page, addAnother);

      await expect(getMessage(page)).toContainText(savedStart);
      await expect(getMessage(page)).toBeInViewport({ ratio: WHOLE });
      await expect(page.getByLabel(amount)).toBeInViewport({ ratio: WHOLE });
      await expect(page.getByLabel(amount)).toBeFocused();
    });
  }

  for (const {
    language,
    path,
    amount,
    category,
    buttonNameList,
    cancel,
    done,
    addAnother,
  } of LANGUAGE_LIST) {
    for (const viewport of VIEWPORT_LIST) {
      test(`shows the whole text of every button in ${language} at ${viewport.width} px`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.goto(path);
        const saveButtonList = buttonNameList.map((name) => page.getByRole('button', { name }));
        await expectWholeButtons(page, [
          page.getByRole('link', { name: cancel }),
          ...saveButtonList,
        ]);

        await page.getByLabel(amount).fill('250');
        await chooseLongCategory(page, {
          trigger: page.getByRole('combobox', { name: category }),
          listName: category,
          category: { main: 'Groceries', sub: 'Market' },
        });
        await clickWithPressTime(page, addAnother);

        await expectWholeButtons(page, [
          page.getByRole('button', { name: done, exact: true }),
          ...saveButtonList,
        ]);
      });
    }
  }

  for (const [kind, category] of Object.entries(LONG_CATEGORY_BY_KIND)) {
    test(`wraps a category name ${kind} inside the message`, async ({ page }) => {
      await createLongCategory(page, category);
      await page.setViewportSize(SMALL_PHONE_VIEWPORT);
      await openNewForm(page);
      await page.getByLabel('Amount').fill('250');
      await chooseLongCategory(page, {
        trigger: page.getByRole('combobox', { name: 'Category' }),
        listName: 'Category',
        category,
      });

      await clickWithPressTime(page, ADD_ANOTHER);

      const text = getMessage(page).locator('[data-slot="alert-description"]');
      await expect(text).toContainText(`${category.main} / ${category.sub}`);
      expect(await checkHasSideOverflow(text)).toBe(false);
      expect(await checkIsInside(text, getMessage(page))).toBe(true);
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    });
  }
});
