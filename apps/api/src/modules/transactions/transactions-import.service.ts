import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { extname } from 'node:path';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

import type {
  CategoryHierarchy,
  SeedSourceRecord,
} from '../../shared/transaction-import/seed.types';
import type { TransactionImportPreviewResponseDto } from './dtos/transaction-import-preview-response.dto';
import type { TransactionImportResponseDto } from './dtos/transaction-import-response.dto';
import type { ExistingCategory } from './transactions.repository';

import { buildImportKey } from '../../shared/transaction-import/build-import-key';
import {
  buildMainCategoryKey,
  buildSubcategoryKey,
} from '../../shared/transaction-import/category-key';
import { convertAmountToString } from '../../shared/transaction-import/convert-amount';
import { deriveCategoryHierarchy } from '../../shared/transaction-import/derive-category-hierarchy';
import { findNearDuplicateCategories } from '../../shared/transaction-import/find-near-duplicate-categories';
import { parseSeedDate } from '../../shared/transaction-import/parse-seed-date';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { TransactionsRepository } from './transactions.repository';

const IMPORT_MAX_REPORTED_ROW_ERRORS = 50;
const ROW_NUMBER_OFFSET = 1;
const NO_ROWS = 0;
const JSON_EXTENSION = '.json';
const CSV_EXTENSION = '.csv';
const REQUIRED_CSV_HEADER_LIST = ['Date', 'Category', 'Type', 'Amount', 'Currency'];
const LEADING_BOM_PATTERN = /^\uFEFF/u;

const CANONICAL_TYPE_BY_LOWERCASE: Readonly<Record<string, 'Expense' | 'Income'>> = {
  expense: 'Expense',
  income: 'Income',
};

const throwValidationError = (message: string, details?: Record<string, unknown>): never => {
  throw new BadRequestException({
    code: ErrorCode.ValidationError,
    message,
    ...(details === undefined ? {} : { details }),
  });
};

const checkIsRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parseJsonRowList = (buffer: Buffer): unknown[] => {
  let parsed: unknown = undefined;
  try {
    parsed = JSON.parse(buffer.toString('utf8').replace(LEADING_BOM_PATTERN, ''));
  } catch {
    throwValidationError('File is not valid JSON');
  }

  if (!Array.isArray(parsed)) {
    return throwValidationError('JSON file must contain an array of transaction rows');
  }

  return parsed;
};

const assertRequiredCsvHeaders = (firstRow: unknown): void => {
  if (!checkIsRecord(firstRow)) {
    return;
  }

  const missingHeaderList = REQUIRED_CSV_HEADER_LIST.filter((header) => !(header in firstRow));

  if (missingHeaderList.length > NO_ROWS) {
    throwValidationError(`Missing required CSV headers: ${missingHeaderList.join(', ')}`);
  }
};

const parseCsvRowList = (buffer: Buffer): unknown[] => {
  let rowList: unknown[] = [];
  try {
    rowList = parse(buffer, { bom: true, columns: true, skip_empty_lines: true, trim: true });
  } catch {
    throwValidationError('File is not valid CSV');
  }

  assertRequiredCsvHeaders(rowList[0]);

  return rowList;
};

const parseRawRowList = (file: Express.Multer.File): unknown[] => {
  const extension = extname(file.originalname).toLowerCase();

  if (extension === JSON_EXTENSION) {
    return parseJsonRowList(file.buffer);
  }

  if (extension === CSV_EXTENSION) {
    return parseCsvRowList(file.buffer);
  }

  return throwValidationError('Unsupported file format. Upload a .json or .csv file');
};

const parseRowDate = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  try {
    return checkIsCalendarDate(parseSeedDate(value)) ? value : undefined;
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

const parseRowType = (value: unknown): 'Expense' | 'Income' | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  return CANONICAL_TYPE_BY_LOWERCASE[value.trim().toLowerCase()];
};

const parseRowAmount = (value: unknown): number | string | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return undefined;
  }

  try {
    return POSITIVE_AMOUNT_PATTERN.test(convertAmountToString(value)) ? value : undefined;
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
  type: 'Expense' | 'Income' | undefined;
  amount: number | string | undefined;
  currency: string | undefined;
  subcategory: SubcategoryField;
}

interface CompleteRowFields {
  date: string;
  category: string;
  type: 'Expense' | 'Income';
  amount: number | string;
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
    [fields.date === undefined, '"Date" must be a parseable MM/DD/YYYY[ HH:mm:ss] date'],
    [fields.category === undefined, '"Category" must be a non-empty string'],
    [fields.type === undefined, '"Type" must be "Expense" or "Income"'],
    [
      fields.amount === undefined,
      '"Amount" must be a positive number with at most two decimal places',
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

const assertRowListBounds = (rawRowList: unknown[]): void => {
  if (rawRowList.length === NO_ROWS) {
    throwValidationError('File contains no transaction rows');
  }

  if (rawRowList.length > TRANSACTION_IMPORT_MAX_ROWS) {
    throwValidationError(
      `File contains ${rawRowList.length} rows, the maximum is ${TRANSACTION_IMPORT_MAX_ROWS}`,
    );
  }
};

const collectValidatedRecords = (
  rawRowList: unknown[],
): { recordList: SeedSourceRecord[]; rowErrorList: string[] } => {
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

const parseImportFile = (file: Express.Multer.File): SeedSourceRecord[] => {
  const rawRowList = parseRawRowList(file);
  assertRowListBounds(rawRowList);

  const { recordList, rowErrorList } = collectValidatedRecords(rawRowList);

  if (rowErrorList.length > NO_ROWS) {
    throwValidationError('Import file failed row validation', {
      rowErrorList: rowErrorList.slice(NO_ROWS, IMPORT_MAX_REPORTED_ROW_ERRORS),
    });
  }

  return recordList;
};

const buildExistingCategoryKeySet = (categoryList: ExistingCategory[]): Set<string> => {
  const mainCategoryKeyById = new Map(
    categoryList
      .filter((category) => category.parentId === null)
      .map((category) => [category.id, buildMainCategoryKey(category)]),
  );
  const subcategoryKeyList = categoryList.flatMap((category) => {
    const parent =
      category.parentId === null ? undefined : mainCategoryKeyById.get(category.parentId);

    return parent === undefined ? [] : [buildSubcategoryKey({ ...category, parent })];
  });

  return new Set([...mainCategoryKeyById.values(), ...subcategoryKeyList]);
};

const buildCategoryNamesToCreate = (
  { topLevelList, childList }: CategoryHierarchy,
  existingCategoryList: ExistingCategory[],
): Pick<
  TransactionImportPreviewResponseDto,
  'topLevelCategoriesToCreateList' | 'childCategoriesToCreateList'
> => {
  const existingKeySet = buildExistingCategoryKeySet(existingCategoryList);

  return {
    topLevelCategoriesToCreateList: topLevelList
      .filter((category) => !existingKeySet.has(buildMainCategoryKey(category)))
      .map((category) => category.name),
    childCategoriesToCreateList: childList
      .filter(({ name, type, parentName }) => {
        const parent = buildMainCategoryKey({ name: parentName, type });

        return !existingKeySet.has(buildSubcategoryKey({ parent, name, type }));
      })
      .map((category) => category.name),
  };
};

@Injectable()
export class TransactionsImportService {
  constructor(
    @Inject(TransactionsRepository) private readonly transactionsRepository: TransactionsRepository,
    @Inject(AnalyticsCacheService) private readonly analyticsCache: AnalyticsCacheService,
  ) {}

  async importTransactions(
    userId: string,
    file: Express.Multer.File,
  ): Promise<TransactionImportResponseDto> {
    const recordList = parseImportFile(file);
    const report = await this.transactionsRepository.runImport({ userId, recordList });

    this.analyticsCache.invalidateUser(userId);

    return {
      inserted: report.inserted,
      skippedDuplicates: report.skippedDuplicates,
      topLevelCategoriesCreated: report.topLevelCreated,
      childCategoriesCreated: report.childrenCreated,
      nearDuplicateClusterList: report.nearDuplicateClusterList,
    };
  }

  async previewImport(
    userId: string,
    file: Express.Multer.File,
  ): Promise<TransactionImportPreviewResponseDto> {
    const recordList = parseImportFile(file);
    const importKeyList = recordList.map((record, rowIndex) =>
      buildImportKey({ record, rowIndex }),
    );

    const [existingImportKeySet, existingCategoryList] = await Promise.all([
      this.transactionsRepository.findExistingImportKeys(userId, importKeyList),
      this.transactionsRepository.findCategoryListByUserId(userId),
    ]);

    const duplicateRows = importKeyList.filter((importKey) =>
      existingImportKeySet.has(importKey),
    ).length;

    return {
      totalRows: recordList.length,
      newRows: recordList.length - duplicateRows,
      duplicateRows,
      ...buildCategoryNamesToCreate(deriveCategoryHierarchy(recordList), existingCategoryList),
      nearDuplicateClusterList: findNearDuplicateCategories(recordList),
    };
  }
}
