import type { TransactionExportRow } from './transaction-export-row';

import { EXPORT_COLUMN_LIST } from './transaction-export-row';

const UTF8_BOM = '﻿';
const ROW_SEPARATOR = '\r\n';
const FIELD_SEPARATOR = ',';
const QUOTE = '"';
const ESCAPED_QUOTE = '""';
const INJECTION_GUARD = "'";
const FIRST_CHARACTER_INDEX = 0;
const AMOUNT_COLUMN: keyof TransactionExportRow = 'Amount';

const INJECTION_TRIGGER_SET = new Set(['=', '+', '-', '@', '\t', '\r']);
const QUOTING_TRIGGER_LIST = [QUOTE, FIELD_SEPARATOR, '\r', '\n'];

const checkNeedsInjectionGuard = (field: string): boolean =>
  [field, field.trimStart()].some((candidate) =>
    INJECTION_TRIGGER_SET.has(candidate.charAt(FIRST_CHARACTER_INDEX)),
  );

const checkNeedsQuoting = (field: string): boolean =>
  QUOTING_TRIGGER_LIST.some((trigger) => field.includes(trigger));

const formatQuotedField = (field: string): string =>
  checkNeedsQuoting(field) ? `${QUOTE}${field.split(QUOTE).join(ESCAPED_QUOTE)}${QUOTE}` : field;

export const escapeCsvField = (field: string): string =>
  formatQuotedField(checkNeedsInjectionGuard(field) ? `${INJECTION_GUARD}${field}` : field);

const formatRecordField = (row: TransactionExportRow, column: keyof TransactionExportRow): string =>
  column === AMOUNT_COLUMN ? formatQuotedField(row[column]) : escapeCsvField(row[column]);

export const formatTransactionsAsCsv = (rowList: readonly TransactionExportRow[]): string => {
  const headerRow = EXPORT_COLUMN_LIST.map(escapeCsvField).join(FIELD_SEPARATOR);
  const recordRowList = rowList.map((row) =>
    EXPORT_COLUMN_LIST.map((column) => formatRecordField(row, column)).join(FIELD_SEPARATOR),
  );

  return `${UTF8_BOM}${[headerRow, ...recordRowList].join(ROW_SEPARATOR)}${ROW_SEPARATOR}`;
};
