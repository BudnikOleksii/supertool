import { IntlMessageFormat } from 'intl-messageformat';
import { describe, expect, it } from 'vitest';

import enMessages from '../../messages/en/transactions-import.json';
import ukMessages from '../../messages/uk/transactions-import.json';

type MessageKey = keyof (typeof enMessages)['errors'];

const VALUES = { missingColumns: 'Type, Amount', maxRows: 3000 };

const prepareTranslate =
  (locale: string, messages: Record<MessageKey, string>) =>
  (key: MessageKey): unknown =>
    new IntlMessageFormat(messages[key], locale).format(VALUES);

const translateEn = prepareTranslate('en', enMessages.errors);
const translateUk = prepareTranslate('uk', ukMessages.errors);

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
