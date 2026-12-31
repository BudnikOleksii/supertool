import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FormField } from '../support/form-field';

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from '../constants/viewport';
import { ACCOUNT_CURRENCY } from '../support/account';
import { accountTest } from '../support/account-test';
import { checkHasSideOverflow, getSpaceBetween } from '../support/element-box';
import { forceTheme } from '../support/force-theme';
import {
  ERROR_COLOR_BY_THEME,
  expectFieldSize,
  expectMessageUnderField,
  getFormField,
} from '../support/form-field';
import {
  createLongCategory,
  expectWholeNameInForm,
  LONG_CATEGORY_BY_KIND,
} from '../support/long-category';
import { failToSave, loseConnection, restoreConnection } from '../support/lost-connection';
import { pressTabUntilFocused } from '../support/press-tab-until-focused';
import {
  CATEGORY_NAME,
  createCategory,
  createRuleOfToday,
  fillPayment,
  getRowList,
  LIST_PATH,
  LIST_URL_WITHOUT_QUERY,
  openNewForm,
  openTransactionsOf,
} from '../support/recurring-transactions';
import { clickWithPressTime, countSaves, getFieldMessageList } from '../support/save-click';

const UNKNOWN_RULE_ID = '00000000-0000-4000-8000-000000000000';
const NONE = 0;
const ONE_ROW = 1;
const PAST_DATE = '2020-01-01';
const FUTURE_DATE = '2099-01-01';
const START_DATE_OUT_OF_BOUNDS = '2205-03-25';
const START_DATE_HINT = 'A start date in the past creates no transactions for past dates.';
const VIEWPORT_BY_DEVICE = { desktop: DESKTOP_VIEWPORT, phone: PHONE_VIEWPORT };
const ACTIVE_LIST_URL = /\/transactions\/recurring\?status=active$/;

const FORM_TEXT_BY_PREFIX = {
  '': { add: 'Add recurring transaction', edit: 'Edit', save: 'Save changes' },
  '/uk': {
    add: 'Додати регулярну транзакцію',
    edit: 'Редагувати',
    save: 'Зберегти зміни',
  },
};

const AMOUNT_ERROR_TEXT = 'Enter a positive amount with up to two decimals.';
const CATEGORY_ERROR_TEXT = 'Choose a category.';
const START_ERROR_TEXT = 'The end date can’t be before the start date.';
const DATE_ERROR_TEXT = 'Enter a valid date.';

const clearDateByPart = async ({ keyboard }: Page): Promise<void> => {
  await keyboard.press('Backspace');
  await keyboard.press('ArrowRight');
  await keyboard.press('Backspace');
  await keyboard.press('ArrowRight');
  await keyboard.press('Backspace');
};

const expectClearedEndDate = async (page: Page): Promise<void> => {
  await expect(page.getByText(START_ERROR_TEXT)).toBeHidden();
  await expect(page.getByText(DATE_ERROR_TEXT)).toBeHidden();
  await expect(page.getByLabel('End date')).toHaveValue('');
  await expect(page.getByLabel('End date')).toBeFocused();
};

const pressAddButton = async (page: Page): Promise<void> => {
  await clickWithPressTime(page, 'Add recurring transaction');
};

accountTest.describe('recurring transactions: the form', () => {
  accountTest('creates a rule that starts today and then edits it', async ({ page }) => {
    const today = await createRuleOfToday(page, '1500.00');
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');
    await expect(getRowList(page)).toContainText('monthly');

    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');

    await page.goto(LIST_PATH);
    await getRowList(page).getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('1500.00');
    await expect(page.getByLabel('Start date')).toHaveValue(today);
    await expect(page.getByLabel('Repeat every')).toHaveValue('1');
    await expect(page.getByRole('combobox', { name: 'Category' })).toContainText(CATEGORY_NAME);
    await page.getByLabel('Amount').fill('1750.50');
    await page.getByLabel('Repeat every').fill('2');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toContainText('UAH 1,750.50');
    await expect(getRowList(page)).toContainText('every 2 months');

    await openTransactionsOf(page, today);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 1,500.00');
  });

  accountTest('starts as a monthly expense from today without an end', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);

    await expect(page.getByRole('button', { name: 'Expense' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      page.getByRole('combobox', { name: `Currency, ${ACCOUNT_CURRENCY}`, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Interval' })).toContainText('Month');
    await expect(page.getByLabel('Repeat every')).toHaveValue('1');
    await expect(page.getByLabel('End date')).toHaveValue('');
    await expect(page.getByText(START_DATE_HINT)).toBeVisible();
  });

  accountTest(
    'keeps the filter after "Cancel" and after an edit that hides the rule',
    async ({ page }) => {
      const today = await createRuleOfToday(page, '20.00');
      await page.goto(`${LIST_PATH}?status=active`);
      await getRowList(page).getByRole('link', { name: 'Edit' }).click();
      await page.getByRole('link', { name: 'Cancel' }).click();
      await expect(page).toHaveURL(ACTIVE_LIST_URL);

      await getRowList(page).getByRole('link', { name: 'Edit' }).click();
      await expect(page.getByLabel('Amount')).toHaveValue('20.00');
      await page.getByLabel('End date').fill(today);
      await page.getByRole('button', { name: 'Save changes' }).click();

      await expect(page).toHaveURL(ACTIVE_LIST_URL);
      await expect(page.getByText('No recurring transaction has this status')).toBeVisible();
    },
  );

  accountTest('does not take an end date typed only in part for no end', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').pressSequentially('12');
    await pressAddButton(page);

    await expect(page.getByText('Enter a valid date.')).toBeVisible();
    await expect(page).toHaveURL(/\/transactions\/recurring\/new/);
    await page.goto(LIST_PATH);
    await expect(page.getByText('No recurring transactions yet')).toBeVisible();
  });

  accountTest('drops the message of an end date cleared part by part', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').fill(PAST_DATE);
    await pressAddButton(page);
    await expect(page.getByText(START_ERROR_TEXT)).toBeVisible();
    await page.getByLabel('End date').focus();

    await clearDateByPart(page);

    await expectClearedEndDate(page);
  });

  accountTest('drops the message of a half-typed end date that is cleared', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('12');
    await pressAddButton(page);
    await expect(page.getByText(DATE_ERROR_TEXT)).toBeVisible();
    await page.getByLabel('End date').focus();

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Backspace');

    await expectClearedEndDate(page);
  });

  accountTest('saves with the first click after the end date is corrected', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').fill(PAST_DATE);
    await pressAddButton(page);
    await expect(page.getByText(START_ERROR_TEXT)).toBeVisible();
    await page.getByLabel('End date').fill(FUTURE_DATE);

    await pressAddButton(page);

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
  });

  accountTest('saves with the first click after the end date was left wrong', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('End date').fill(PAST_DATE);
    await page.getByLabel('Note').focus();
    await page.getByLabel('End date').fill(FUTURE_DATE);

    await pressAddButton(page);

    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
  });

  accountTest('says why a rule without a date left is not saved', async ({ page }) => {
    await createCategory(page);
    await openNewForm(page);
    await fillPayment(page, '20.00');
    await page.getByLabel('Start date').fill('2024-01-01');
    await page.getByLabel('End date').fill('2024-02-01');
    await page.getByRole('button', { name: 'Add recurring transaction' }).click();

    await expect(
      page.getByText('This recurring transaction has no date from today on.'),
    ).toBeVisible();
    await expect(page.getByLabel('Amount')).toHaveValue('20.00');
  });
});

const WRONG_AMOUNT = '0';

const NEW_FORM = {
  submitName: 'Add recurring transaction',
  open: async (page: Page): Promise<void> => {
    await createCategory(page);
    await openNewForm(page);
  },
};

const EDIT_FORM = {
  submitName: 'Save changes',
  open: async (page: Page): Promise<void> => {
    await createRuleOfToday(page, '20.00');
    await getRowList(page).getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('20.00');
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
  ...Object.entries(VIEWPORT_BY_DEVICE).map(([device, viewport]) => ({
    title: `a wrong end date in the new form on a ${device}`,
    form: NEW_FORM,
    viewport,
    label: 'End date',
    value: PAST_DATE,
    messageList: [AMOUNT_ERROR_TEXT, CATEGORY_ERROR_TEXT, START_ERROR_TEXT],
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
    title: 'a wrong end date in the edit form on a desktop',
    form: EDIT_FORM,
    viewport: DESKTOP_VIEWPORT,
    label: 'End date',
    value: PAST_DATE,
    messageList: [START_ERROR_TEXT],
    focusedLabel: 'End date',
  },
];

const RIGHT_VALUE_CLICK_LIST = [
  {
    title: 'new',
    submitName: NEW_FORM.submitName,
    openFilled: async (page: Page): Promise<void> => {
      await NEW_FORM.open(page);
      await fillPayment(page, '20.00');
    },
  },
  { title: 'edit', submitName: EDIT_FORM.submitName, openFilled: EDIT_FORM.open },
];

accountTest.describe('recurring transactions: the first click on the save button', () => {
  for (const {
    title,
    form,
    viewport,
    label,
    value,
    messageList,
    focusedLabel,
  } of WRONG_VALUE_CLICK_LIST) {
    accountTest(`submits once from ${title}`, async ({ page }) => {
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

  for (const { title, submitName, openFilled } of RIGHT_VALUE_CLICK_LIST) {
    accountTest(
      `saves right values once from the amount of the ${title} form`,
      async ({ page }) => {
        await openFilled(page);
        await page.getByLabel('Amount').fill('125.50');
        const saveCounter = await countSaves(page);

        await clickWithPressTime(page, submitName);

        await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
        await expect(getRowList(page)).toHaveCount(ONE_ROW);
        await expect(getRowList(page)).toContainText('UAH 125.50');
        saveCounter.expectOneRequest();
      },
    );
  }
});

accountTest.describe('recurring transactions: a save without a connection', () => {
  accountTest('keeps the values of a new rule, and saves it once', async ({ page }) => {
    await createCategory(page);
    const today = await openNewForm(page);
    await fillPayment(page, '125.50');
    await page.getByLabel('Note').fill('typed note');
    await page.getByLabel('Repeat every').fill('2');

    await loseConnection(page);
    await failToSave(page, 'Add recurring transaction');
    await expect(page.getByLabel('Amount')).toHaveValue('125.50');
    await expect(
      page.getByRole('combobox', { name: `Category, ${CATEGORY_NAME}`, exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel('Note')).toHaveValue('typed note');
    await expect(page.getByLabel('Start date')).toHaveValue(today);
    await expect(page.getByLabel('Repeat every')).toHaveValue('2');

    await restoreConnection(page);
    await pressAddButton(page);
    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 125.50');
    await expect(getRowList(page)).toContainText('every 2 months');
  });

  accountTest('keeps the changed amount of an edited rule, and saves it', async ({ page }) => {
    await createRuleOfToday(page, '20.00');
    await getRowList(page).getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Amount')).toHaveValue('20.00');
    await page.getByLabel('Amount').fill('125.50');

    await loseConnection(page);
    await failToSave(page, 'Save changes');
    await expect(page.getByLabel('Amount')).toHaveValue('125.50');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(LIST_URL_WITHOUT_QUERY);
    await expect(getRowList(page)).toHaveCount(ONE_ROW);
    await expect(getRowList(page)).toContainText('UAH 125.50');
  });
});

const getFormFieldList = (page: Page): FormField[] => {
  const amount = getFormField(page, 'Amount');
  const currency = getFormField(page, 'Currency');
  const category = getFormField(page, 'Category');
  const startDate = getFormField(page, 'Start date');
  const step = getFormField(page, 'Repeat every (number of intervals)');
  const endDate = getFormField(page, 'End date (optional)');

  return [
    {
      field: amount,
      control: amount.locator('input'),
      message: AMOUNT_ERROR_TEXT,
    },
    {
      field: currency,
      control: currency.locator('button'),
      message: 'Choose a valid currency.',
    },
    { field: category, control: category.locator('button'), message: CATEGORY_ERROR_TEXT },
    {
      field: startDate,
      control: startDate.locator('input'),
      message: 'Enter a date from January 2000 to December of next year.',
    },
    {
      field: step,
      control: step.locator('input'),
      message: 'Enter a whole number from 1 to 99.',
    },
    { field: endDate, control: endDate.locator('input'), message: DATE_ERROR_TEXT },
  ];
};

const expectHintUnderStartDate = async (page: Page): Promise<void> => {
  const startDate = getFormField(page, 'Start date');
  const hint = startDate.locator('[data-slot="field-description"]');
  await expect(hint).toHaveText(START_DATE_HINT);
  expect(await getSpaceBetween(startDate.locator('input'), hint)).toBeGreaterThanOrEqual(NONE);
};

accountTest.describe('recurring transactions: the first wrong field of the form', () => {
  accountTest(
    'gets the focus and says why it is wrong, with the keyboard alone',
    async ({ page }) => {
      await createCategory(page);
      await openNewForm(page);
      const address = page.url();
      const category = page.getByRole('combobox', { name: 'Category, Select a category' });
      await page.getByLabel('Amount').focus();

      await page.keyboard.type('12.50');
      await pressTabUntilFocused(page, page.getByLabel('Note'));
      await page.keyboard.type('Rent');
      await page.keyboard.press('Enter');

      await expect(category).toBeFocused();
      await expect(category).toHaveAttribute('aria-expanded', 'false');
      await expect(category).toHaveAttribute('aria-invalid', 'true');
      await expect(category).toHaveAccessibleDescription('Choose a category.');
      await expect(page.getByRole('listbox')).toHaveCount(NONE);
      expect(page.url()).toBe(address);

      await page.keyboard.press('ArrowDown');
      await expect(page.getByRole('option', { name: CATEGORY_NAME })).toBeFocused();
      await page.keyboard.press('Enter');

      const chosenCategory = page.getByRole('combobox', {
        name: `Category, ${CATEGORY_NAME}`,
        exact: true,
      });
      await expect(chosenCategory).toBeFocused();
      await expect(chosenCategory).not.toHaveAttribute('aria-invalid');
      await expect(page.getByText('Choose a category.')).toBeHidden();
    },
  );

  accountTest('shows its focus also to a user of the mouse', async ({ page }) => {
    await forceTheme(page, 'light');
    await createCategory(page);
    await openNewForm(page);
    const category = page.getByRole('combobox', { name: 'Category, Select a category' });
    await expect(category).toHaveCSS('box-shadow', 'none');
    await page.getByLabel('Amount').fill('12.50');

    await pressAddButton(page);

    await expect(category).toBeFocused();
    await expect(category).toHaveAttribute('aria-expanded', 'false');
    await expect(category).not.toHaveCSS('box-shadow', 'none');
    await expect(category).toHaveCSS('border-color', ERROR_COLOR_BY_THEME.light);
  });

  accountTest('has the names of the currency and the category in Ukrainian', async ({ page }) => {
    await createCategory(page);
    await page.goto(`/uk${LIST_PATH}/new`);

    await expect(
      page.getByRole('combobox', { name: `Валюта, ${ACCOUNT_CURRENCY}`, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Категорія, Оберіть категорію', exact: true }),
    ).toBeVisible();
  });
});

accountTest.describe('recurring transactions: the look of the form', () => {
  for (const [device, viewport] of Object.entries(VIEWPORT_BY_DEVICE)) {
    for (const [theme, errorColor] of Object.entries(ERROR_COLOR_BY_THEME)) {
      accountTest(
        `keeps the fields and their messages in place on a ${device} in the ${theme} theme`,
        async ({ page }) => {
          await page.setViewportSize(viewport);
          await forceTheme(page, theme);
          await createCategory(page);
          await openNewForm(page);
          const fieldList = getFormFieldList(page);
          const currency = getFormField(page, 'Currency').locator('button');
          const category = getFormField(page, 'Category').locator('button');

          await expect(currency).toHaveText(`${ACCOUNT_CURRENCY}▼`);
          await expect(category).toHaveText('Select a category');
          await expectHintUnderStartDate(page);
          await Promise.all(
            fieldList.map(async (formField) => {
              await expectFieldSize(formField);
              await expect(formField.control).not.toHaveCSS('border-color', errorColor);
            }),
          );

          await currency.click();
          await page.getByRole('option', { name: ACCOUNT_CURRENCY, exact: true }).click();
          await page.getByLabel('Start date').fill(START_DATE_OUT_OF_BOUNDS);
          await page.getByLabel('Repeat every').fill('0');
          await page.getByLabel('End date').pressSequentially('12');
          await pressAddButton(page);

          await expect(currency).toHaveText('Select a currency▼');
          await expect(category).toHaveText('Select a category');
          await expectHintUnderStartDate(page);
          await Promise.all(
            fieldList.map(async (formField) => {
              await expectMessageUnderField(formField);
              await expectFieldSize(formField);
              await expect(formField.control).toHaveCSS('border-color', errorColor);
            }),
          );
        },
      );
    }
  }
});

accountTest.describe('recurring transactions: the hint of the amount', () => {
  accountTest('has the decimal mark of the language', async ({ page }) => {
    await createCategory(page);
    await page.goto(`${LIST_PATH}/new`);
    await expect(page.getByLabel('Amount')).toHaveAttribute('placeholder', '0.00');

    await page.goto(`/uk${LIST_PATH}/new`);
    await expect(page.getByLabel('Сума')).toHaveAttribute('placeholder', '0,00');
  });
});

accountTest.describe('recurring transactions: a long name of the chosen category', () => {
  for (const [device, viewport] of Object.entries(VIEWPORT_BY_DEVICE)) {
    for (const [kind, category] of Object.entries(LONG_CATEGORY_BY_KIND)) {
      accountTest(`is whole in the form on a ${device} with names ${kind}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await createLongCategory(page, category);
        await page.goto(`${LIST_PATH}/new`);

        await expectWholeNameInForm(page, category);
      });
    }
  }
});

test.describe('recurring transactions: the pages of the form', () => {
  test('says that an unknown rule does not exist', async ({ page }) => {
    await page.goto(`${LIST_PATH}/${UNKNOWN_RULE_ID}/edit?status=paused`);

    await expect(page.getByText('This recurring transaction does not exist.')).toBeVisible();
    await page.getByRole('link', { name: 'Back to recurring transactions' }).click();
    await expect(page).toHaveURL(/\/transactions\/recurring\?status=paused$/);
  });

  for (const [prefix, text] of Object.entries(FORM_TEXT_BY_PREFIX)) {
    test(`fit a phone on ${prefix}${LIST_PATH}`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto(`${prefix}${LIST_PATH}/new`);
      await expect(page.getByRole('button', { name: text.add })).toBeVisible();
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

      await page.goto(`${prefix}${LIST_PATH}`);
      await getRowList(page).first().getByRole('link', { name: text.edit }).click();
      await expect(page.getByRole('button', { name: text.save })).toBeVisible();
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    });
  }
});
