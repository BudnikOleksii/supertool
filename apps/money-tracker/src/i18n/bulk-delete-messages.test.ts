import { IntlMessageFormat } from 'intl-messageformat';
import { describe, expect, it } from 'vitest';

import enMessages from '../../messages/en/bulk-delete.json';
import ukMessages from '../../messages/uk/bulk-delete.json';

type MessageKey = keyof (typeof enMessages)['recurring'];

const prepareTranslate =
  (locale: string, messages: Record<MessageKey, string>) =>
  (key: MessageKey, values: Record<string, number>): unknown =>
    new IntlMessageFormat(messages[key], locale).format(values);

const translateEn = prepareTranslate('en', enMessages.recurring);
const translateUk = prepareTranslate('uk', ukMessages.recurring);

const GONE_COUNT = 3;

describe('the English texts of the bulk delete of recurring transactions', () => {
  it.each([
    { count: 1, item: '1 recurring transaction' },
    { count: 2, item: '2 recurring transactions' },
    { count: 5, item: '5 recurring transactions' },
  ])('names $item in the confirmation and in a partial result', ({ count, item }) => {
    expect(translateEn('confirmBody', { count })).toBe(
      `Delete ${item}? The transactions already created stay. This action cannot be undone.`,
    );
    expect(translateEn('partial', { deleted: count, failed: GONE_COUNT })).toBe(
      `Deleted ${item}. Not deleted, because no longer there: 3.`,
    );
  });

  it.each([
    { failed: 1, text: 'The recurring transaction was not deleted, because it no longer exists.' },
    {
      failed: 2,
      text: 'None of the 2 recurring transactions was deleted, because they no longer exist.',
    },
    {
      failed: 5,
      text: 'None of the 5 recurring transactions was deleted, because they no longer exist.',
    },
  ])('says that none of $failed was deleted', ({ failed, text }) => {
    expect(translateEn('totalFailure', { failed })).toBe(text);
  });
});

describe('the Ukrainian texts of the bulk delete of recurring transactions', () => {
  it.each([
    { count: 1, item: '1 регулярну транзакцію' },
    { count: 2, item: '2 регулярні транзакції' },
    { count: 5, item: '5 регулярних транзакцій' },
    { count: 21, item: '21 регулярну транзакцію' },
  ])('names $item in the confirmation and in a partial result', ({ count, item }) => {
    expect(translateUk('confirmBody', { count })).toBe(
      `Видалити ${item}? Уже створені транзакції залишаться. Цю дію неможливо скасувати.`,
    );
    expect(translateUk('partial', { deleted: count, failed: GONE_COUNT })).toBe(
      `Видалено ${item}. Не видалено, бо більше не існує: 3.`,
    );
  });

  it.each([
    { failed: 1, text: 'Регулярну транзакцію не видалено, бо її більше не існує.' },
    {
      failed: 2,
      text: 'Жодну з 2 регулярних транзакцій не видалено, бо їх більше не існує.',
    },
    {
      failed: 5,
      text: 'Жодну з 5 регулярних транзакцій не видалено, бо їх більше не існує.',
    },
    {
      failed: 21,
      text: 'Жодну з 21 регулярної транзакції не видалено, бо їх більше не існує.',
    },
  ])('says that none of $failed was deleted', ({ failed, text }) => {
    expect(translateUk('totalFailure', { failed })).toBe(text);
  });
});
