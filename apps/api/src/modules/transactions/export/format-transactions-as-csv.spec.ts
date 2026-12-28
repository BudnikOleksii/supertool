import { describe, expect, it } from 'vitest';

import type { TransactionExportRow } from './transaction-export-row';

import { escapeCsvField, formatTransactionsAsCsv } from './format-transactions-as-csv';

const UTF8_BOM = '﻿';
const HEADER_ROW = 'Date,Category,Subcategory,Type,Amount,Currency,Note';

const buildRow = (overrides: Partial<TransactionExportRow> = {}): TransactionExportRow => ({
  Date: '2025-02-03',
  Category: 'Food',
  Subcategory: 'Groceries',
  Type: 'Expense',
  Amount: '1234.56',
  Currency: 'UAH',
  Note: 'Lunch',
  ...overrides,
});

describe('escapeCsvField', () => {
  it('leaves a plain field untouched', () => {
    expect(escapeCsvField('Food')).toBe('Food');
  });

  it('wraps a field containing a comma in double quotes', () => {
    expect(escapeCsvField('Food, drinks')).toBe('"Food, drinks"');
  });

  it('doubles embedded double quotes and wraps the field', () => {
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
  });

  it('wraps a field containing a newline', () => {
    expect(escapeCsvField('line1\nline2')).toBe('"line1\nline2"');
  });

  it('wraps a field containing a carriage return', () => {
    expect(escapeCsvField('line1\rline2')).toBe('"line1\rline2"');
  });

  it('guards and quotes a field that begins with a carriage return', () => {
    expect(escapeCsvField('\rvalue')).toBe('"\'\rvalue"');
  });

  it('preserves Cyrillic and Unicode characters', () => {
    expect(escapeCsvField('Продукти')).toBe('Продукти');
  });

  it('leaves an empty field empty', () => {
    expect(escapeCsvField('')).toBe('');
  });
});

describe('escapeCsvField injection safety', () => {
  it('neutralises a leading equals sign', () => {
    expect(escapeCsvField('=1+1')).toBe("'=1+1");
  });

  it('neutralises a leading plus sign', () => {
    expect(escapeCsvField('+1')).toBe("'+1");
  });

  it('neutralises a leading minus sign', () => {
    expect(escapeCsvField('-1')).toBe("'-1");
  });

  it('neutralises a leading at sign', () => {
    expect(escapeCsvField('@cmd')).toBe("'@cmd");
  });

  it('neutralises a leading tab character', () => {
    expect(escapeCsvField('\tvalue')).toBe("'\tvalue");
  });

  it('neutralises injection and still quotes when a comma is present', () => {
    expect(escapeCsvField('=SUM(A1,A2)')).toBe('"\'=SUM(A1,A2)"');
  });
});

describe('escapeCsvField injection safety after leading whitespace', () => {
  it('guards a formula after a leading space and keeps the space', () => {
    expect(escapeCsvField(' =1+1')).toBe("' =1+1");
  });

  it.each([
    ['  =1', "'  =1"],
    ['  +1', "'  +1"],
    ['  -1', "'  -1"],
    ['  @1', "'  @1"],
    ['\u00A0=1', "'\u00A0=1"],
    ['\u00A0+1', "'\u00A0+1"],
    ['\u00A0-1', "'\u00A0-1"],
    ['\u00A0@1', "'\u00A0@1"],
    ['\n=1', '"\'\n=1"'],
    ['\n+1', '"\'\n+1"'],
    ['\n-1', '"\'\n-1"'],
    ['\n@1', '"\'\n@1"'],
    [' \t=1', "' \t=1"],
    [' \t+1', "' \t+1"],
    [' \t-1', "' \t-1"],
    [' \t@1', "' \t@1"],
  ])('guards %j and keeps its whitespace', (value, expected) => {
    expect(escapeCsvField(value)).toBe(expected);
  });

  it('quotes a guarded field that contains a comma', () => {
    expect(escapeCsvField('  @SUM(A1,A2)')).toBe('"\'  @SUM(A1,A2)"');
  });

  it.each(['  Lunch', 'a = b', ' '])('leaves "%s" without a leading trigger unchanged', (value) => {
    expect(escapeCsvField(value)).toBe(value);
  });
});

describe('escapeCsvField with an apostrophe at the start', () => {
  it.each([
    ["'=Food", "''=Food"],
    ["''=Food", "'''=Food"],
  ])('guards %j with one more apostrophe', (value, expected) => {
    expect(escapeCsvField(value)).toBe(expected);
  });

  it.each(["'90s", "'Food"])('leaves %j unchanged', (value) => {
    expect(escapeCsvField(value)).toBe(value);
  });
});

describe('formatTransactionsAsCsv', () => {
  it('prepends a UTF-8 BOM and emits the stable header row', () => {
    const actual = formatTransactionsAsCsv([]);

    expect(actual).toBe(`${UTF8_BOM}${HEADER_ROW}\r\n`);
  });

  it('emits one CRLF-terminated record per transaction in column order', () => {
    const actual = formatTransactionsAsCsv([buildRow()]);

    expect(actual).toBe(
      `${UTF8_BOM}${HEADER_ROW}\r\n2025-02-03,Food,Groceries,Expense,1234.56,UAH,Lunch\r\n`,
    );
  });

  it('keeps a large amount as an exact string with no grouping', () => {
    const actual = formatTransactionsAsCsv([buildRow({ Amount: '1000000.00' })]);

    expect(actual).toContain(',1000000.00,');
  });

  it('escapes a note containing quotes, commas and newlines', () => {
    const actual = formatTransactionsAsCsv([buildRow({ Note: 'a,"b"\nc' })]);

    expect(actual).toContain('"a,""b""\nc"');
  });

  it('guards a note whose formula follows a leading space', () => {
    const actual = formatTransactionsAsCsv([buildRow({ Note: ' =1+1' })]);

    expect(actual).toContain(",UAH,' =1+1\r\n");
  });

  it('does not guard an amount that starts with a trigger character', () => {
    const actual = formatTransactionsAsCsv([buildRow({ Amount: '-5.00' })]);

    expect(actual).toContain(',-5.00,');
  });

  it('quotes an amount that contains a comma without guarding it', () => {
    const actual = formatTransactionsAsCsv([buildRow({ Amount: '-1,234.56' })]);

    expect(actual).toContain(',"-1,234.56",');
  });
});
