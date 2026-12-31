import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import type { TransactionImportRowErrorReason } from '@supertool/config/src/api-limits/transaction-import';
import { TRANSACTION_IMPORT_ROW_ERROR_REASON } from '@supertool/config/src/api-limits/transaction-import';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';

import type { SeedSourceRecord } from './seed.types';

import { checkIsRecord } from '../type-guards/check-is-record';
import { convertAmountToString } from './convert-amount';
import { parseSeedDate } from './parse-seed-date';

const ROW_NUMBER_OFFSET = 1;

const ROW_ERROR_TEXT_BY_REASON: Record<TransactionImportRowErrorReason, string> = {
  INVALID_DATE:
    '"Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space',
  INVALID_CATEGORY: '"Category" must be a non-empty string',
  INVALID_TYPE: '"Type" must be "Expense" or "Income"',
  INVALID_AMOUNT: '"Amount" must be a number greater than 0 after rounding to two decimal places',
  INVALID_CURRENCY: '"Currency" must be a known ISO 4217 currency code',
  INVALID_SUBCATEGORY: '"Subcategory" must be a string when present',
  NOT_AN_OBJECT: 'must be an object with Date, Category, Type, Amount and Currency fields',
};

type SourceType = 'Expense' | 'Income';

const CANONICAL_TYPE_BY_LOWERCASE: ReadonlyMap<string, SourceType> = new Map([
  ['expense', 'Expense'],
  ['income', 'Income'],
]);

const parseRowDate = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  try {
    parseSeedDate(value);

    return value;
  } catch {
    return undefined;
  }
};

const parseRowName = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }

  return value.trim();
};

const parseRowType = (value: unknown): SourceType | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  return CANONICAL_TYPE_BY_LOWERCASE.get(value.trim().toLowerCase());
};

const parseRowAmount = (value: unknown): string | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return undefined;
  }

  try {
    const amount = convertAmountToString(value);

    return POSITIVE_AMOUNT_PATTERN.test(amount) ? amount : undefined;
  } catch {
    return undefined;
  }
};

const parseRowCurrency = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !checkIsCurrencyCode(value)) {
    return undefined;
  }

  return value;
};

interface SubcategoryField {
  value: string | undefined;
  isValid: boolean;
}

const parseRowSubcategory = (value: unknown): SubcategoryField => {
  if (value === undefined || value === null) {
    return { value: undefined, isValid: true };
  }

  if (typeof value !== 'string') {
    return { value: undefined, isValid: false };
  }

  const trimmed = value.trim();

  return { value: trimmed === '' ? undefined : trimmed, isValid: true };
};

interface ImportRowError {
  rowNumber: number;
  reason: TransactionImportRowErrorReason;
  message: string;
}

interface RowValidationResult {
  record?: SeedSourceRecord;
  errorList: ImportRowError[];
}

interface ParsedRowFields {
  date: string | undefined;
  category: string | undefined;
  type: SourceType | undefined;
  amount: string | undefined;
  currency: string | undefined;
  subcategory: SubcategoryField;
}

interface CompleteRowFields {
  date: string;
  category: string;
  type: SourceType;
  amount: string;
  currency: string;
  subcategory: SubcategoryField;
}

const parseRowFields = (rawRow: Record<string, unknown>): ParsedRowFields => ({
  date: parseRowDate(rawRow['Date']),
  category: parseRowName(rawRow['Category']),
  type: parseRowType(rawRow['Type']),
  amount: parseRowAmount(rawRow['Amount']),
  currency: parseRowCurrency(rawRow['Currency']),
  subcategory: parseRowSubcategory(rawRow['Subcategory']),
});

const buildRowError = (
  rowNumber: number,
  reason: TransactionImportRowErrorReason,
): ImportRowError => ({
  rowNumber,
  reason,
  message: `Row ${rowNumber}: ${ROW_ERROR_TEXT_BY_REASON[reason]}`,
});

const buildRowFieldErrorList = (fields: ParsedRowFields, rowNumber: number): ImportRowError[] => {
  const failureList: readonly (readonly [boolean, TransactionImportRowErrorReason])[] = [
    [fields.date === undefined, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidDate],
    [fields.category === undefined, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidCategory],
    [fields.type === undefined, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidType],
    [fields.amount === undefined, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidAmount],
    [fields.currency === undefined, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidCurrency],
    [!fields.subcategory.isValid, TRANSACTION_IMPORT_ROW_ERROR_REASON.invalidSubcategory],
  ];

  return failureList.flatMap(([hasError, reason]) =>
    hasError ? [buildRowError(rowNumber, reason)] : [],
  );
};

const checkIsCompleteRow = (
  fields: ParsedRowFields,
): fields is ParsedRowFields & CompleteRowFields =>
  fields.date !== undefined &&
  fields.category !== undefined &&
  fields.type !== undefined &&
  fields.amount !== undefined &&
  fields.currency !== undefined &&
  fields.subcategory.isValid;

const buildRecordFromFields = (fields: CompleteRowFields): SeedSourceRecord => ({
  Date: fields.date,
  Category: fields.category,
  Type: fields.type,
  Amount: fields.amount,
  Currency: fields.currency,
  ...(fields.subcategory.value === undefined ? {} : { Subcategory: fields.subcategory.value }),
});

const buildRowRecord = (rawRow: unknown, rowIndex: number): RowValidationResult => {
  const rowNumber = rowIndex + ROW_NUMBER_OFFSET;

  if (!checkIsRecord(rawRow)) {
    return {
      errorList: [buildRowError(rowNumber, TRANSACTION_IMPORT_ROW_ERROR_REASON.notAnObject)],
    };
  }

  const fields = parseRowFields(rawRow);

  if (!checkIsCompleteRow(fields)) {
    return { errorList: buildRowFieldErrorList(fields, rowNumber) };
  }

  return { record: buildRecordFromFields(fields), errorList: [] };
};

interface ParsedImportRows {
  recordList: SeedSourceRecord[];
  rowErrorList: ImportRowError[];
}

export const parseImportRows = (rawRowList: unknown[]): ParsedImportRows => {
  const recordList: SeedSourceRecord[] = [];
  const rowErrorList: ImportRowError[] = [];

  rawRowList.forEach((rawRow, rowIndex) => {
    const { record, errorList } = buildRowRecord(rawRow, rowIndex);
    rowErrorList.push(...errorList);
    if (record !== undefined) {
      recordList.push(record);
    }
  });

  return { recordList, rowErrorList };
};
