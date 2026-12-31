export const VALID_IMPORT_ROW = {
  Date: '02/03/2025 15:41:17',
  Category: 'Їжа',
  Type: 'Expense',
  Amount: 1588.29,
  Currency: 'UAH',
  Subcategory: 'Кафе',
};

const DATE_ERROR =
  '"Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space';
const CATEGORY_ERROR = '"Category" must be a non-empty string';
const TYPE_ERROR = '"Type" must be "Expense" or "Income"';
const CURRENCY_ERROR = '"Currency" must be a known ISO 4217 currency code';
const SUBCATEGORY_ERROR = '"Subcategory" must be a string when present';
const AMOUNT_ERROR =
  '"Amount" must be a number greater than 0 after rounding to two decimal places';
const NOT_AN_OBJECT_ERROR =
  'must be an object with Date, Category, Type, Amount and Currency fields';

export interface WrongRow {
  label: string;
  row: unknown;
  reason: string;
  error: string;
}

export interface ExpectedRowError {
  rowNumber: number;
  reason: string;
  message: string;
}

export const buildRowError = ({
  rowNumber,
  reason,
  error,
}: Pick<WrongRow, 'reason' | 'error'> & { rowNumber: number }): ExpectedRowError => ({
  rowNumber,
  reason,
  message: `Row ${rowNumber}: ${error}`,
});

export const DATE_ROW_ERROR = { reason: 'INVALID_DATE', error: DATE_ERROR };
export const TYPE_ROW_ERROR = { reason: 'INVALID_TYPE', error: TYPE_ERROR };
export const AMOUNT_ROW_ERROR = { reason: 'INVALID_AMOUNT', error: AMOUNT_ERROR };

export const WRONG_FIELD_ROW_LIST: WrongRow[] = [
  { label: 'a wrong date', row: { ...VALID_IMPORT_ROW, Date: '02/30/2025' }, ...DATE_ROW_ERROR },
  {
    label: 'a wrong ISO date',
    row: { ...VALID_IMPORT_ROW, Date: '2027-02-29' },
    ...DATE_ROW_ERROR,
  },
  {
    label: 'an empty category',
    row: { ...VALID_IMPORT_ROW, Category: ' ' },
    reason: 'INVALID_CATEGORY',
    error: CATEGORY_ERROR,
  },
  { label: 'an unknown type', row: { ...VALID_IMPORT_ROW, Type: 'Transfer' }, ...TYPE_ROW_ERROR },
  { label: 'an amount of zero', row: { ...VALID_IMPORT_ROW, Amount: 0 }, ...AMOUNT_ROW_ERROR },
  { label: 'a negative amount', row: { ...VALID_IMPORT_ROW, Amount: -5 }, ...AMOUNT_ROW_ERROR },
  {
    label: 'an unknown currency',
    row: { ...VALID_IMPORT_ROW, Currency: 'ZZZ' },
    reason: 'INVALID_CURRENCY',
    error: CURRENCY_ERROR,
  },
  {
    label: 'a subcategory that is not a text',
    row: { ...VALID_IMPORT_ROW, Subcategory: 7 },
    reason: 'INVALID_SUBCATEGORY',
    error: SUBCATEGORY_ERROR,
  },
];

export const WRONG_ROW_LIST: WrongRow[] = [
  ...WRONG_FIELD_ROW_LIST,
  {
    label: 'a type that is the name of an object property',
    row: { ...VALID_IMPORT_ROW, Type: 'constructor' },
    ...TYPE_ROW_ERROR,
  },
  {
    label: 'a text in the place of the object',
    row: 'not-a-row',
    reason: 'NOT_AN_OBJECT',
    error: NOT_AN_OBJECT_ERROR,
  },
];
