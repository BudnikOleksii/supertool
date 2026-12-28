import { describe, expect, it } from 'vitest';

import { normalizeTransactionType } from './normalize-transaction-type';

describe('normalizeTransactionType', () => {
  it.each([
    ['Income', 'income'],
    ['Expense', 'expense'],
  ])('converts %s to %s', (sourceType, expected) => {
    expect(normalizeTransactionType(sourceType)).toBe(expected);
  });

  it.each(['Transfer', 'income', '', 'constructor'])(
    'throws on the unknown type "%s" instead of reading it as an expense',
    (sourceType) => {
      expect(() => normalizeTransactionType(sourceType)).toThrow(
        `Unknown transaction type: "${sourceType}"`,
      );
    },
  );
});
