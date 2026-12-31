import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { extname } from 'node:path';

import {
  TRANSACTION_IMPORT_MAX_ROWS,
  TRANSACTION_IMPORT_REFUSAL_REASON,
} from '@supertool/config/src/api-limits/transaction-import';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type {
  CategoryHierarchy,
  CheckImportResult,
  SeedSourceRecord,
} from '../../shared/transaction-import/seed.types';
import type { TransactionImportPreviewResponseDto } from './dtos/transaction-import-preview-response.dto';
import type { TransactionImportResponseDto } from './dtos/transaction-import-response.dto';
import type { ExistingCategory } from './transactions.repository';

import { ImportCategoryMissingError } from '../../shared/errors/import-category-missing-error';
import {
  buildMainCategoryKey,
  buildSubcategoryKey,
} from '../../shared/transaction-import/category-key';
import { deriveCategoryHierarchy } from '../../shared/transaction-import/derive-category-hierarchy';
import { findNearDuplicateCategories } from '../../shared/transaction-import/find-near-duplicate-categories';
import { parseImportRows } from '../../shared/transaction-import/parse-import-rows';
import { planImport } from '../../shared/transaction-import/plan-import';
import { checkIsRecord } from '../../shared/type-guards/check-is-record';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { buildPreviewToken } from './build-preview-token';
import { removeFormulaGuard } from './csv-formula-guard';
import { TransactionsRepository } from './transactions.repository';

const IMPORT_MAX_REPORTED_ROW_ERRORS = 50;
const NO_ROWS = 0;
const JSON_EXTENSION = '.json';
const CSV_EXTENSION = '.csv';
const REQUIRED_CSV_HEADER_LIST = ['Date', 'Category', 'Type', 'Amount', 'Currency'];
const GUARDED_CSV_HEADER_SET = new Set(['Category', 'Subcategory']);
const LEADING_BOM_PATTERN = /^\uFEFF/u;

const throwValidationError = (message: string, details?: Record<string, unknown>): never => {
  throw new BadRequestException({
    code: ErrorCode.ValidationError,
    message,
    ...(details === undefined ? {} : { details }),
  });
};

const parseJsonRowList = (buffer: Buffer): unknown[] => {
  let parsed: unknown = undefined;
  try {
    parsed = JSON.parse(buffer.toString('utf8').replace(LEADING_BOM_PATTERN, ''));
  } catch {
    throwValidationError('File is not valid JSON', {
      reason: TRANSACTION_IMPORT_REFUSAL_REASON.invalidJson,
    });
  }

  if (!Array.isArray(parsed)) {
    return throwValidationError('JSON file must contain an array of transaction rows', {
      reason: TRANSACTION_IMPORT_REFUSAL_REASON.notAList,
    });
  }

  return parsed;
};

const assertRequiredCsvHeaders = (firstRow: unknown): void => {
  if (!checkIsRecord(firstRow)) {
    return;
  }

  const missingHeaderList = REQUIRED_CSV_HEADER_LIST.filter((header) => !(header in firstRow));

  if (missingHeaderList.length > NO_ROWS) {
    throwValidationError(`Missing required CSV headers: ${missingHeaderList.join(', ')}`, {
      reason: TRANSACTION_IMPORT_REFUSAL_REASON.missingColumns,
      missingColumnList: missingHeaderList,
    });
  }
};

const removeRowFormulaGuards = (row: unknown): unknown =>
  checkIsRecord(row)
    ? Object.fromEntries(
        Object.entries(row).map(([header, value]) => [
          header,
          typeof value === 'string' && GUARDED_CSV_HEADER_SET.has(header)
            ? removeFormulaGuard(value)
            : value,
        ]),
      )
    : row;

const parseCsvRowList = (buffer: Buffer): unknown[] => {
  let rowList: unknown[] = [];
  try {
    rowList = parse(buffer, { bom: true, columns: true, skip_empty_lines: true, trim: true });
  } catch {
    throwValidationError('File is not valid CSV', {
      reason: TRANSACTION_IMPORT_REFUSAL_REASON.invalidCsv,
    });
  }

  assertRequiredCsvHeaders(rowList[0]);

  return rowList.map(removeRowFormulaGuards);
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

const assertRowListBounds = (rawRowList: unknown[]): void => {
  if (rawRowList.length === NO_ROWS) {
    throwValidationError('File contains no transaction rows', {
      reason: TRANSACTION_IMPORT_REFUSAL_REASON.noTransactions,
    });
  }

  if (rawRowList.length > TRANSACTION_IMPORT_MAX_ROWS) {
    throwValidationError(
      `File contains ${rawRowList.length} rows, the maximum is ${TRANSACTION_IMPORT_MAX_ROWS}`,
      { reason: TRANSACTION_IMPORT_REFUSAL_REASON.tooManyRows },
    );
  }
};

const parseImportFile = (file: Express.Multer.File): SeedSourceRecord[] => {
  const rawRowList = parseRawRowList(file);
  assertRowListBounds(rawRowList);

  const { recordList, rowErrorList } = parseImportRows(rawRowList);

  if (rowErrorList.length > NO_ROWS) {
    throwValidationError('Import file failed row validation', {
      rowErrorList: rowErrorList.slice(NO_ROWS, IMPORT_MAX_REPORTED_ROW_ERRORS),
      rowErrorCount: rowErrorList.length,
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

const buildOutdatedPreviewError = (cause?: Error): ConflictException =>
  new ConflictException(
    {
      code: ErrorCode.Conflict,
      message: 'The preview does not describe this import any more. Preview the file again',
    },
    { cause },
  );

const rethrowImportError = (error: unknown): never => {
  throw error instanceof ImportCategoryMissingError ? buildOutdatedPreviewError(error) : error;
};

const buildPreviewCheck =
  ({
    userId,
    fileContent,
    previewToken,
  }: {
    userId: string;
    fileContent: Buffer;
    previewToken: string;
  }): CheckImportResult =>
  ({ report, createdTopLevelNameList, createdChildNameList }) => {
    const resultToken = buildPreviewToken({
      userId,
      fileContent,
      preview: {
        totalRows: report.inserted + report.skippedDuplicates,
        newRows: report.inserted,
        duplicateRows: report.skippedDuplicates,
        topLevelCategoriesToCreateList: createdTopLevelNameList,
        childCategoriesToCreateList: createdChildNameList,
        nearDuplicateClusterList: report.nearDuplicateClusterList,
      },
    });

    if (resultToken !== previewToken) {
      throw buildOutdatedPreviewError();
    }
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
    previewToken?: string,
  ): Promise<TransactionImportResponseDto> {
    const recordList = parseImportFile(file);
    const report = await this.transactionsRepository
      .runImport({
        userId,
        recordList,
        checkResult:
          previewToken === undefined
            ? undefined
            : buildPreviewCheck({ userId, fileContent: file.buffer, previewToken }),
      })
      .catch(rethrowImportError);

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
    const [existingImportKeySet, existingCategoryList] = await Promise.all([
      this.transactionsRepository.findImportKeySetByUserId(userId),
      this.transactionsRepository.findCategoryListByUserId(userId),
    ]);

    const newRecordList = planImport({ recordList, existingImportKeySet })
      .filter(({ isKnown }) => !isKnown)
      .map(({ record }) => record);

    const preview = {
      totalRows: recordList.length,
      newRows: newRecordList.length,
      duplicateRows: recordList.length - newRecordList.length,
      ...buildCategoryNamesToCreate(deriveCategoryHierarchy(newRecordList), existingCategoryList),
      nearDuplicateClusterList: findNearDuplicateCategories(recordList),
    };

    return {
      ...preview,
      previewToken: buildPreviewToken({ userId, fileContent: file.buffer, preview }),
    };
  }
}
