import { IntlMessageFormat } from 'intl-messageformat';
import { describe, expect, it } from 'vitest';

import { TRANSACTION_IMPORT_ROW_ERROR_REASON } from '@supertool/config/src/api-limits/transaction-import';

import enMessages from '../../messages/en/transactions-import.json';
import ukMessages from '../../messages/uk/transactions-import.json';

const ROW_NUMBER = 2999;
const VALUES = { missingColumns: 'Type, Amount', maxRows: 3000, rowNumber: ROW_NUMBER };

const prepareTranslate =
  <TKey extends string>(locale: string, messages: Record<TKey, string>) =>
  (key: TKey): unknown =>
    new IntlMessageFormat(messages[key], locale).format(VALUES);

const translateEn = prepareTranslate('en', enMessages.errors);
const translateUk = prepareTranslate('uk', ukMessages.errors);
const translateRowErrorEn = prepareTranslate('en', enMessages.rowErrors);
const translateRowErrorUk = prepareTranslate('uk', ukMessages.rowErrors);

describe('the English texts of a refused import', () => {
  it.each([
    ['VALIDATION_ERROR', 'The file could not be imported. Check the file and try again.'],
    [
      'invalidRows',
      'The file could not be imported. Review the issues below, fix the file, and try again.',
    ],
    ['INVALID_JSON', 'The file is not valid JSON. Check its content or export it again.'],
    [
      'NOT_A_LIST',
      'The JSON file does not hold a list of transactions. Choose a file whose content is a list.',
    ],
    [
      'INVALID_CSV',
      'The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed.',
    ],
    [
      'MISSING_COLUMNS',
      'The first line of the file must name every required column. Missing: Type, Amount.',
    ],
    [
      'TOO_MANY_ROWS',
      'The file has too many rows. The limit is 3,000. Choose a file with fewer rows.',
    ],
  ] as const)('has the text of %s', (key, text) => {
    expect(translateEn(key)).toBe(text);
  });
});

describe('the Ukrainian texts of a refused import', () => {
  it.each([
    ['VALIDATION_ERROR', 'Не вдалося імпортувати файл. Перевірте файл і спробуйте ще раз.'],
    [
      'invalidRows',
      'Не вдалося імпортувати файл. Перегляньте проблеми нижче, виправте файл і спробуйте ще раз.',
    ],
    ['INVALID_JSON', 'Файл не є коректним JSON. Перевірте його вміст або експортуйте його ще раз.'],
    ['NOT_A_LIST', 'JSON-файл не містить списку транзакцій. Оберіть файл, вміст якого є списком.'],
    [
      'INVALID_CSV',
      'Файл не є коректним CSV. Перевірте, що в кожному рядку однакова кількість стовпців і що всі лапки закриті.',
    ],
    [
      'MISSING_COLUMNS',
      'У першому рядку файлу мають бути назви всіх обовʼязкових стовпців. Бракує: Type, Amount.',
    ],
    [
      'TOO_MANY_ROWS',
      'У файлі забагато рядків. Обмеження: 3\u00A0000. Оберіть файл із меншою кількістю рядків.',
    ],
  ] as const)('has the text of %s', (key, text) => {
    expect(translateUk(key)).toBe(text);
  });
});

describe('the kinds of the errors of rows', () => {
  it.each([
    ['English', enMessages.rowErrors],
    ['Ukrainian', ukMessages.rowErrors],
  ])('each have a text in %s', (_language, messages) => {
    expect(Object.keys(messages)).toEqual(Object.values(TRANSACTION_IMPORT_ROW_ERROR_REASON));
  });
});

describe('the English texts of the errors of rows', () => {
  it.each([
    [
      'INVALID_DATE',
      'Row 2999: "Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space',
    ],
    ['INVALID_CATEGORY', 'Row 2999: "Category" must be a non-empty string'],
    ['INVALID_TYPE', 'Row 2999: "Type" must be "Expense" or "Income"'],
    [
      'INVALID_AMOUNT',
      'Row 2999: "Amount" must be a number greater than 0 after rounding to two decimal places',
    ],
    ['INVALID_CURRENCY', 'Row 2999: "Currency" must be a known ISO 4217 currency code'],
    ['INVALID_SUBCATEGORY', 'Row 2999: "Subcategory" must be a string when present'],
    [
      'NOT_AN_OBJECT',
      'Row 2999: must be an object with Date, Category, Type, Amount and Currency fields',
    ],
  ] as const)('has the text of %s', (key, text) => {
    expect(translateRowErrorEn(key)).toBe(text);
  });
});

describe('the Ukrainian texts of the errors of rows', () => {
  it.each([
    [
      'INVALID_DATE',
      'Рядок 2999: у стовпці «Date» має бути день, який існує, у форматі MM/DD/YYYY або YYYY-MM-DD, з часом після пробілу або без нього',
    ],
    ['INVALID_CATEGORY', 'Рядок 2999: у стовпці «Category» має бути непорожній текст'],
    ['INVALID_TYPE', 'Рядок 2999: у стовпці «Type» має бути «Expense» або «Income»'],
    [
      'INVALID_AMOUNT',
      'Рядок 2999: у стовпці «Amount» має бути число, більше за 0 після округлення до двох знаків після коми',
    ],
    [
      'INVALID_CURRENCY',
      'Рядок 2999: у стовпці «Currency» має бути відомий код валюти за ISO 4217',
    ],
    [
      'INVALID_SUBCATEGORY',
      'Рядок 2999: у стовпці «Subcategory» має бути текст, якщо значення вказано',
    ],
    [
      'NOT_AN_OBJECT',
      'Рядок 2999: має бути обʼєктом із полями Date, Category, Type, Amount і Currency',
    ],
  ] as const)('has the text of %s', (key, text) => {
    expect(translateRowErrorUk(key)).toBe(text);
  });
});
