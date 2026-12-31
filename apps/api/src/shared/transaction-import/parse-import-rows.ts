import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';

import type { SeedSourceRecord } from './seed.types';

import { checkIsRecord } from '../type-guards/check-is-record';
import { convertAmountToString } from './convert-amount';
import { parseSeedDate } from './parse-seed-date';

const ROW_NUMBER_OFFSET = 1;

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

interface RowValidationResult {
  record?: SeedSourceRecord;
  errorList: string[];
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

const buildRowFieldErrorList = (fields: ParsedRowFields, rowLabel: string): string[] => {
  const failureList: readonly (readonly [boolean, string])[] = [
    [
      fields.date === undefined,
      '"Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space',
    ],
    [fields.category === undefined, '"Category" must be a non-empty string'],
    [fields.type === undefined, '"Type" must be "Expense" or "Income"'],
    [
      fields.amount === undefined,
      '"Amount" must be a number greater than 0 after rounding to two decimal places',
    ],
    [fields.currency === undefined, '"Currency" must be a known ISO 4217 currency code'],
    [!fields.subcategory.isValid, '"Subcategory" must be a string when present'],
  ];

  return failureList.flatMap(([hasError, message]) =>
    hasError ? [`${rowLabel}: ${message}`] : [],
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
  const rowLabel = `Row ${rowIndex + ROW_NUMBER_OFFSET}`;

  if (!checkIsRecord(rawRow)) {
    return {
      errorList: [
        `${rowLabel}: must be an object with Date, Category, Type, Amount and Currency fields`,
      ],
    };
  }

  const fields = parseRowFields(rawRow);

  if (!checkIsCompleteRow(fields)) {
    return { errorList: buildRowFieldErrorList(fields, rowLabel) };
  }

  return { record: buildRecordFromFields(fields), errorList: [] };
};

interface ParsedImportRows {
  recordList: SeedSourceRecord[];
  rowErrorList: string[];
}

export const parseImportRows = (rawRowList: unknown[]): ParsedImportRows => {
  const recordList: SeedSourceRecord[] = [];
  const rowErrorList: string[] = [];

  rawRowList.forEach((rawRow, rowIndex) => {
    const { record, errorList } = buildRowRecord(rawRow, rowIndex);
    rowErrorList.push(...errorList);
    if (record !== undefined) {
      recordList.push(record);
    }
  });

  return { recordList, rowErrorList };
};
