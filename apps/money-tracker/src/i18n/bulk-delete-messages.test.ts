import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import enMessages from '../../messages/en/bulk-delete.json';
import ukMessages from '../../messages/uk/bulk-delete.json';

const translateEn = createTranslator({ locale: 'en', messages: enMessages });
const translateUk = createTranslator({ locale: 'uk', messages: ukMessages });

const GONE_COUNT = 3;

describe('the English texts of the bulk delete of recurring transactions', () => {
  it.each([
    { count: 1, item: '1 recurring transaction' },
    { count: 2, item: '2 recurring transactions' },
    { count: 5, item: '5 recurring transactions' },
  ])('names $item in the confirmation and in a partial result', ({ count, item }) => {
    expect(translateEn('recurring.confirmBody', { count })).toBe(
      `Delete ${item}? The transactions already created stay. This action cannot be undone.`,
    );
    expect(translateEn('recurring.partial', { deleted: count, failed: GONE_COUNT })).toBe(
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
    expect(translateEn('recurring.totalFailure', { failed })).toBe(text);
  });
});

describe('the Ukrainian texts of the bulk delete of recurring transactions', () => {
  it.each([
    { count: 1, item: '1 регулярну транзакцію' },
    { count: 2, item: '2 регулярні транзакції' },
    { count: 5, item: '5 регулярних транзакцій' },
    { count: 21, item: '21 регулярну транзакцію' },
  ])('names $item in the confirmation and in a partial result', ({ count, item }) => {
    expect(translateUk('recurring.confirmBody', { count })).toBe(
      `Видалити ${item}? Уже створені транзакції залишаться. Цю дію неможливо скасувати.`,
    );
    expect(translateUk('recurring.partial', { deleted: count, failed: GONE_COUNT })).toBe(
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
    expect(translateUk('recurring.totalFailure', { failed })).toBe(text);
  });
});
