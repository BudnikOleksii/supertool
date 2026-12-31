import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { join } from 'node:path';

import { UPLOAD_FILE_DIR } from '../constants/environment';
import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside, getBox } from '../support/element-box';
import { expectHeadingLevels } from '../support/heading-levels';
import {
  importSampleTransactions,
  openSampleTransactionList,
  readSampleRowList,
  SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING,
  SAMPLE_PERIOD,
  SAMPLE_TRANSACTION_COUNT,
  uploadSampleFile,
} from '../support/sample-transactions';
import { expectSmallSpaceBetweenChildren } from '../support/small-space';

const INVALID_FILE_PATH = join(UPLOAD_FILE_DIR, 'invalid-transactions.json');
const UNSUPPORTED_FILE_PATH = join(UPLOAD_FILE_DIR, 'unsupported-file.txt');

const IMPORT_HEADING_LEVELS = '1 2 3';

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

const LONG_FILE_NAME_LENGTH = 60;
const LONG_NAME_FILE = {
  name: '.json'.padStart(LONG_FILE_NAME_LENGTH, 'transactions'),
  mimeType: 'application/json',
  buffer: Buffer.from('[]'),
};
const WIDE_VIEWPORT_LIST = [
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const prepareCategoriesFile = (categoryList: string[]) => ({
  name: 'similar-names.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify(
      categoryList.map((category) => ({
        Date: '03/01/2024 09:00:00',
        Category: category,
        Type: 'Expense',
        Amount: '10.25',
        Currency: 'UAH',
      })),
    ),
  ),
});

const SIMILAR_NAMES_FILE = prepareCategoriesFile(['Coffee', 'coffee']);
const TWO_SIMILAR_GROUPS_FILE = prepareCategoriesFile(['Coffee', 'coffee', 'Rent', 'rent']);

const INVALID_ROW_COUNT = 30;
const LISTED_ERROR_COUNT = 50;

const MANY_ERRORS_FILE = {
  name: 'many-errors.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify(
      Array.from({ length: INVALID_ROW_COUNT }, () => ({
        Date: '03/01/2024 09:00:00',
        Category: 'Salary',
        Type: 'Gift',
        Amount: 'ten',
        Currency: 'UAH',
      })),
    ),
  ),
};

const EVERY_ERROR_FILE = {
  name: 'every-error.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify([
      {
        Date: '02/30/2025',
        Category: ' ',
        Type: 'Transfer',
        Amount: 0,
        Currency: 'ZZZ',
        Subcategory: 7,
      },
      'not-a-row',
    ]),
  ),
};

const EVERY_ERROR_COPY_LIST = [
  {
    path: '/transactions/import',
    previewButton: 'Preview import',
    title: 'Row errors',
    errorList: [
      'Row 1: "Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space',
      'Row 1: "Category" must be a non-empty string',
      'Row 1: "Type" must be "Expense" or "Income"',
      'Row 1: "Amount" must be a number greater than 0 after rounding to two decimal places',
      'Row 1: "Currency" must be a known ISO 4217 currency code',
      'Row 1: "Subcategory" must be a string when present',
      'Row 2: must be an object with Date, Category, Type, Amount and Currency fields',
    ],
  },
  {
    path: '/uk/transactions/import',
    previewButton: 'Попередній перегляд',
    title: 'Помилки в рядках',
    errorList: [
      'Рядок 1: у стовпці «Date» має бути день, який існує, у форматі MM/DD/YYYY або YYYY-MM-DD, з часом після пробілу або без нього',
      'Рядок 1: у стовпці «Category» має бути непорожній текст',
      'Рядок 1: у стовпці «Type» має бути «Expense» або «Income»',
      'Рядок 1: у стовпці «Amount» має бути число, більше за 0 після округлення до двох знаків після коми',
      'Рядок 1: у стовпці «Currency» має бути відомий код валюти за ISO 4217',
      'Рядок 1: у стовпці «Subcategory» має бути текст, якщо значення вказано',
      'Рядок 2: має бути обʼєктом із полями Date, Category, Type, Amount і Currency',
    ],
  },
];

const FILE_WITHOUT_TRANSACTIONS_LIST = [
  {
    name: 'only-header.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Date,Category,Subcategory,Type,Amount,Currency,Note\n'),
  },
  { name: 'empty-list.json', mimeType: 'application/json', buffer: Buffer.from('[]') },
];

const NO_TRANSACTIONS_COPY_LIST = [
  {
    path: '/transactions/import',
    previewButton: 'Preview import',
    message: 'The file has no transactions. Choose a file with at least one transaction.',
    issuesBelow: 'Review the issues below',
  },
  {
    path: '/uk/transactions/import',
    previewButton: 'Попередній перегляд',
    message: 'У файлі немає транзакцій. Оберіть файл, у якому є принаймні одна транзакція.',
    issuesBelow: 'Перегляньте проблеми нижче',
  },
];

const TOO_MANY_ROWS_COUNT = 3001;

const REFUSED_FILE_LIST = [
  {
    file: { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{nope') },
    message: 'The file is not valid JSON. Check its content or export it again.',
    ukrainianMessage: 'Файл не є коректним JSON. Перевірте його вміст або експортуйте його ще раз.',
  },
  {
    file: {
      name: 'object.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"Date":"03/01/2024"}'),
    },
    message:
      'The JSON file does not hold a list of transactions. Choose a file whose content is a list.',
    ukrainianMessage:
      'JSON-файл не містить списку транзакцій. Оберіть файл, вміст якого є списком.',
  },
  {
    file: {
      name: 'open-quote.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Date,Category,Type,Amount,Currency\n03/01/2024,"Food,Expense,1,UAH\n'),
    },
    message:
      'The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed.',
    ukrainianMessage:
      'Файл не є коректним CSV. Перевірте, що в кожному рядку однакова кількість стовпців і що всі лапки закриті.',
  },
  {
    file: {
      name: 'missing-columns.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Date,Category,Currency\n03/01/2024,Food,UAH\n'),
    },
    message: 'The first line of the file must name every required column. Missing: Type, Amount.',
    ukrainianMessage:
      'У першому рядку файлу мають бути назви всіх обовʼязкових стовпців. Бракує: Type, Amount.',
  },
  {
    file: {
      name: 'too-many-rows.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify(
          Array.from({ length: TOO_MANY_ROWS_COUNT }, () => ({
            Date: '03/01/2024',
            Category: 'Food',
            Type: 'Expense',
            Amount: '1.00',
            Currency: 'UAH',
          })),
        ),
      ),
    },
    message: 'The file has too many rows. The limit is 3,000. Choose a file with fewer rows.',
    ukrainianMessage:
      'У файлі забагато рядків. Обмеження: 3\u00A0000. Оберіть файл із меншою кількістю рядків.',
  },
];

const REFUSED_FILE_CASE_LIST = REFUSED_FILE_LIST.flatMap(({ file, message, ukrainianMessage }) => [
  {
    file,
    message,
    path: '/transactions/import',
    previewButton: 'Preview import',
    issuesBelow: 'Review the issues below',
  },
  {
    file,
    message: ukrainianMessage,
    path: '/uk/transactions/import',
    previewButton: 'Попередній перегляд',
    issuesBelow: 'Перегляньте проблеми нижче',
  },
]);

const FIRST_ROW_INDEX = 0;
const OTHER_TAB_ROW_COUNT = 2;
const OTHER_TAB_AMOUNT_LIST = ['UAH 80.00', 'UAH 120.50'];

const importTwoSampleRows = async (page: Page): Promise<void> => {
  const rowList = readSampleRowList().slice(FIRST_ROW_INDEX, OTHER_TAB_ROW_COUNT);

  await page.goto('/transactions/import');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'two-rows.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rowList)),
  });
  await page.getByRole('button', { name: 'Preview import' }).click();
  await page.getByRole('button', { name: 'Import 2 transactions' }).click();
  await expect(page.getByText('Transactions imported: 2')).toBeVisible();
};

const expectAmountList = async (page: Page, amountList: string[]): Promise<void> => {
  await expect(
    page
      .getByRole('main')
      .getByRole('listitem')
      .getByText(/^UAH\s[\d,.]+$/),
  ).toHaveText(amountList);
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
    await expectAmountList(page, SAMPLE_AMOUNT_LIST_BY_DATE_DESCENDING);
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

  test('says how many errors a file has when the list does not hold all of them', async ({
    page,
  }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(MANY_ERRORS_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();

    await expect(page.getByText('Showing the first 50 of 60 errors.')).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Row errors' }).getByRole('listitem'),
    ).toHaveCount(LISTED_ERROR_COUNT);
  });

  for (const { path, previewButton, title, errorList } of EVERY_ERROR_COPY_LIST) {
    test(`lists every kind of row error in the language of ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.locator('input[type="file"]').setInputFiles(EVERY_ERROR_FILE);
      await page.getByRole('button', { name: previewButton, exact: true }).click();

      await expect(page.getByRole('region', { name: title }).getByRole('listitem')).toHaveText(
        errorList,
      );
    });
  }

  for (const { path, previewButton, message, issuesBelow } of NO_TRANSACTIONS_COPY_LIST) {
    for (const file of FILE_WITHOUT_TRANSACTIONS_LIST) {
      test(`says that ${file.name} has no transactions on ${path}`, async ({ page }) => {
        await page.goto(path);
        await page.locator('input[type="file"]').setInputFiles(file);
        await page.getByRole('button', { name: previewButton }).click();

        await expect(page.getByText(message, { exact: true })).toBeVisible();
        await expect(page.getByText(issuesBelow)).toBeHidden();
      });
    }
  }

  for (const { file, message, path, previewButton, issuesBelow } of REFUSED_FILE_CASE_LIST) {
    test(`says why it refuses ${file.name} on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.locator('input[type="file"]').setInputFiles(file);
      await page.getByRole('button', { name: previewButton }).click();

      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await expect(page.getByText(issuesBelow)).toBeHidden();
    });
  }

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

test.describe('import: an out-of-date preview', () => {
  test('imports nothing after a change in another tab until the user confirms the new preview', async ({
    page,
  }) => {
    await page.goto('/transactions/import');
    await uploadSampleFile(page);

    const otherPage = await page.context().newPage();
    await importTwoSampleRows(otherPage);

    await page
      .getByRole('button', { name: `Import ${SAMPLE_TRANSACTION_COUNT} transactions` })
      .click();

    await expect(
      page.getByText('The data changed after the preview, so nothing was imported.'),
    ).toBeVisible();
    await expect(page.getByText('New rows: 4')).toBeVisible();
    await expect(page.getByText('Duplicate rows: 2')).toBeVisible();

    await openSampleTransactionList(otherPage);
    await expectAmountList(otherPage, OTHER_TAB_AMOUNT_LIST);

    await page.getByRole('button', { name: 'Import 4 transactions' }).click();

    await expect(page.getByText('Transactions imported: 4')).toBeVisible();
  });
});

test.describe('import: the headings', () => {
  test('skips no level in the preview and in the result', async ({ page }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(SIMILAR_NAMES_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();
    await expect(page.getByRole('heading', { name: 'Import preview' })).toBeVisible();

    await expectHeadingLevels(page, IMPORT_HEADING_LEVELS);

    await page.getByRole('button', { name: 'Import 2 transactions' }).click();
    await expect(page.getByRole('heading', { name: 'Import complete' })).toBeVisible();

    await expectHeadingLevels(page, IMPORT_HEADING_LEVELS);
  });
});

test.describe('import: the layout', () => {
  test('puts the similar names under the description, in the column of the title', async ({
    page,
  }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(SIMILAR_NAMES_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();

    const title = page.getByText('Similar category names found', { exact: true });
    const alert = page.getByRole('alert').filter({ has: title });
    const nameList = alert.getByRole('list');

    await expect(nameList).toHaveText('Coffee, coffee');

    const titleBox = await getBox(title);
    const descriptionBox = await getBox(alert.getByText('These names look alike'));
    const nameListBox = await getBox(nameList);

    expect(nameListBox.x).toBeCloseTo(titleBox.x);
    expect(nameListBox.y).toBeGreaterThanOrEqual(descriptionBox.y + descriptionBox.height);
  });

  test('keeps 4 px between the name and the size of a file, and between two row errors', async ({
    page,
  }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(MANY_ERRORS_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();

    const fileName = page.getByText(MANY_ERRORS_FILE.name, { exact: true });
    const errorList = page.getByRole('region', { name: 'Row errors' }).getByRole('list');

    await expectSmallSpaceBetweenChildren(errorList, 'column');
    await expectSmallSpaceBetweenChildren(fileName.locator('..'), 'column');
  });

  test('keeps 4 px between two groups of similar names', async ({ page }) => {
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(TWO_SIMILAR_GROUPS_FILE);
    await page.getByRole('button', { name: 'Preview import' }).click();

    const groupList = page
      .getByRole('alert')
      .filter({ hasText: 'Similar category names found' })
      .getByRole('list');

    await expectSmallSpaceBetweenChildren(groupList, 'column');
  });

  test('puts the buttons under a long file name on a phone', async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/transactions/import');
    await page.locator('input[type="file"]').setInputFiles(LONG_NAME_FILE);

    const card = page.getByTestId('import-file-card');
    const fileName = card.getByText(LONG_NAME_FILE.name, { exact: true });
    const replaceButton = card.getByRole('button', { name: 'Replace file' });
    const removeButton = card.getByRole('button', { name: 'Remove file' });

    await expect(fileName).toBeVisible();

    const fileNameBox = await getBox(fileName);
    const replaceBox = await getBox(replaceButton);
    const removeBox = await getBox(removeButton);
    const fileNameBottom = fileNameBox.y + fileNameBox.height;

    expect(replaceBox.y).toBeGreaterThanOrEqual(fileNameBottom);
    expect(removeBox.y).toBeGreaterThanOrEqual(fileNameBottom);
    expect(await checkIsInside(replaceButton, card)).toBe(true);
    expect(await checkIsInside(removeButton, card)).toBe(true);
    expect(await checkIsInside(fileName, card)).toBe(true);
    expect(await checkHasSideOverflow(fileName)).toBe(false);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
  });

  for (const viewport of WIDE_VIEWPORT_LIST) {
    test(`keeps the buttons beside a long file name at a width of ${viewport.width} px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/transactions/import');
      await page.locator('input[type="file"]').setInputFiles(LONG_NAME_FILE);

      const card = page.getByTestId('import-file-card');
      const fileName = card.getByText(LONG_NAME_FILE.name, { exact: true });

      await expect(fileName).toBeVisible();

      const fileNameBox = await getBox(fileName);
      const replaceBox = await getBox(card.getByRole('button', { name: 'Replace file' }));
      const removeBox = await getBox(card.getByRole('button', { name: 'Remove file' }));

      expect(replaceBox.x).toBeGreaterThanOrEqual(fileNameBox.x + fileNameBox.width);
      expect(replaceBox.y).toBeLessThan(fileNameBox.y + fileNameBox.height);
      expect(removeBox.x).toBeGreaterThan(replaceBox.x);
      expect(removeBox.y).toBeCloseTo(replaceBox.y);
    });
  }
});
