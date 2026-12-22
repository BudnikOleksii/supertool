import { describe, expect, it } from 'vitest';

import { parseFileName } from './parse-file-name';

describe('parseFileName', () => {
  it.each([
    ['attachment; filename="transactions.csv"', 'transactions.csv'],
    ['attachment; filename=transactions.json', 'transactions.json'],
    ['attachment; filename="a.csv"; size=10', 'a.csv'],
    ['attachment', undefined],
    [null, undefined],
  ])('reads %j as %j', (header, expected) => {
    expect(parseFileName(header)).toBe(expected);
  });
});
