import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { SeedReport } from '../../shared/transaction-import/seed.types';
import type { TransactionsRepository } from './transactions.repository';

import {
  AMOUNT_ROW_ERROR,
  buildRowError,
  DATE_ROW_ERROR,
  TYPE_ROW_ERROR,
  VALID_IMPORT_ROW,
  WRONG_ROW_LIST,
} from '../../../test/helpers/import-rows';
import { ImportCategoryMissingError } from '../../shared/errors/import-category-missing-error';
import { buildImportKeyList } from '../../shared/transaction-import/build-import-key';
import { checkIsRecord } from '../../shared/type-guards/check-is-record';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { TransactionsImportService } from './transactions-import.service';

const EXPECTED_REPORTED_ROW_ERROR_CAP = 50;
const SINGLE_CALL = 1;
const PREVIEW_TOTAL_ROWS = 2;
const SINGLE_ROW = 1;

const EMPTY_SEED_REPORT: SeedReport = {
  inserted: 0,
  skippedDuplicates: 0,
  topLevelCreated: 0,
  childrenCreated: 0,
  nearDuplicateClusterList: [],
};

const CSV_HEADER_LINE = 'Date,Category,Type,Amount,Currency,Subcategory';
const UTF8_BOM = '\uFEFF';

const buildFile = (originalname: string, content: string): Express.Multer.File =>
  ({ originalname, buffer: Buffer.from(content, 'utf8') }) as unknown as Express.Multer.File;

const buildJsonFile = (rowList: unknown[]): Express.Multer.File =>
  buildFile('import.json', JSON.stringify(rowList));

const prepareRowList = (length: number): unknown[] =>
  Array.from({ length }, () => VALID_IMPORT_ROW);

const buildCsvFile = (lineList: string[]): Express.Multer.File =>
  buildFile('import.csv', [CSV_HEADER_LINE, ...lineList].join('\n'));

const buildRepositoryDouble = () => ({
  runImport: vi.fn().mockResolvedValue(EMPTY_SEED_REPORT),
  findImportKeySetByUserId: vi.fn().mockResolvedValue(new Set<string>()),
  findCategoryListByUserId: vi.fn<TransactionsRepository['findCategoryListByUserId']>(() =>
    Promise.resolve([]),
  ),
});

const buildService = (repositoryDouble: ReturnType<typeof buildRepositoryDouble>) =>
  new TransactionsImportService(
    repositoryDouble as unknown as TransactionsRepository,
    new AnalyticsCacheService(),
  );

const getBadRequestBody = async (promise: Promise<unknown>): Promise<Record<string, unknown>> => {
  const caught: unknown = await promise.then(
    () => undefined,
    (error: unknown) => error,
  );

  if (!(caught instanceof BadRequestException)) {
    throw new Error('expected a BadRequestException');
  }

  const body = caught.getResponse();

  if (!checkIsRecord(body)) {
    throw new Error('expected an object exception body');
  }

  return body;
};

const getRowErrorList = (body: Record<string, unknown>): unknown[] => {
  const { details } = body;

  if (!checkIsRecord(details) || !Array.isArray(details['rowErrorList'])) {
    throw new Error('expected details.rowErrorList');
  }

  return details['rowErrorList'];
};

describe('TransactionsImportService', () => {
  describe('importTransactions', () => {
    it('ingests a JSON array and delegates validated records to the repository', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      const actual = await service.importTransactions(
        'user-id',
        buildJsonFile([VALID_IMPORT_ROW, { ...VALID_IMPORT_ROW, Subcategory: undefined }]),
      );

      expect(repositoryDouble.runImport).toHaveBeenCalledWith({
        userId: 'user-id',
        recordList: [
          {
            Date: '02/03/2025 15:41:17',
            Category: 'Їжа',
            Type: 'Expense',
            Amount: '1588.29',
            Currency: 'UAH',
            Subcategory: 'Кафе',
          },
          {
            Date: '02/03/2025 15:41:17',
            Category: 'Їжа',
            Type: 'Expense',
            Amount: '1588.29',
            Currency: 'UAH',
          },
        ],
      });
      expect(actual).toEqual({
        inserted: 0,
        skippedDuplicates: 0,
        topLevelCategoriesCreated: 0,
        childCategoriesCreated: 0,
        nearDuplicateClusterList: [],
      });
    });

    it('ingests CSV rows keeping amounts as strings, never coerced to numbers', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      await service.importTransactions(
        'user-id',
        buildCsvFile(['02/03/2025 15:41:17,Їжа,Expense,1588.29,UAH,Кафе']),
      );

      const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
      expect(input.recordList[0].Amount).toBe('1588.29');
    });

    it.each([{ amount: 10.005 }, { amount: '10.005' }])(
      'rounds the amount $amount half up to 10.01',
      async ({ amount }) => {
        const repositoryDouble = buildRepositoryDouble();
        const service = buildService(repositoryDouble);

        await service.importTransactions(
          'user-id',
          buildJsonFile([{ ...VALID_IMPORT_ROW, Amount: amount }]),
        );

        const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
        expect(input.recordList[0].Amount).toBe('10.01');
      },
    );

    it('accepts case-variant types and canonicalizes them so they persist as income', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      await service.importTransactions(
        'user-id',
        buildJsonFile([
          { ...VALID_IMPORT_ROW, Type: 'income' },
          { ...VALID_IMPORT_ROW, Type: 'INCOME' },
          { ...VALID_IMPORT_ROW, Type: 'expense' },
        ]),
      );

      const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
      expect(input.recordList.map((record: { Type: string }) => record.Type)).toEqual([
        'Income',
        'Income',
        'Expense',
      ]);
    });

    it('imports a BOM-prefixed CSV file', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      await service.importTransactions(
        'user-id',
        buildFile(
          'import.csv',
          `${UTF8_BOM}${CSV_HEADER_LINE}\n02/03/2025 15:41:17,Їжа,Expense,1588.29,UAH,Кафе`,
        ),
      );

      const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
      expect(input.recordList).toEqual([
        {
          Date: '02/03/2025 15:41:17',
          Category: 'Їжа',
          Type: 'Expense',
          Amount: '1588.29',
          Currency: 'UAH',
          Subcategory: 'Кафе',
        },
      ]);
    });

    it('imports a BOM-prefixed JSON file', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      await service.importTransactions(
        'user-id',
        buildFile('import.json', `${UTF8_BOM}${JSON.stringify([VALID_IMPORT_ROW])}`),
      );

      const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
      expect(input.recordList).toEqual([{ ...VALID_IMPORT_ROW, Amount: '1588.29' }]);
    });

    it.each([
      { category: "'=Food", subcategory: "'-Bar", expected: ['=Food', '-Bar'] },
      { category: "'90s", subcategory: "'Food", expected: ["'90s", "'Food"] },
    ])(
      'reads the CSV names $category and $subcategory as $expected',
      async ({ category, subcategory, expected }) => {
        const repositoryDouble = buildRepositoryDouble();
        const service = buildService(repositoryDouble);

        await service.importTransactions(
          'user-id',
          buildCsvFile([`02/03/2025,${category},Expense,1.00,UAH,${subcategory}`]),
        );

        const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
        expect([input.recordList[0].Category, input.recordList[0].Subcategory]).toEqual(expected);
      },
    );

    it('keeps the apostrophe of a name in a JSON file', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      await service.importTransactions(
        'user-id',
        buildJsonFile([{ ...VALID_IMPORT_ROW, Category: "'=Food", Subcategory: "'-Bar" }]),
      );

      const [input] = repositoryDouble.runImport.mock.calls[0] ?? [];
      expect(input.recordList[0]).toMatchObject({ Category: "'=Food", Subcategory: "'-Bar" });
    });

    it('maps the seed report onto the execute response', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const expectedCluster = {
        normalizedKey: 'їжа',
        rawNameList: ['Їжа', 'їжа'],
        hasMixedScript: false,
      };
      repositoryDouble.runImport.mockResolvedValue({
        inserted: 2,
        skippedDuplicates: 1,
        topLevelCreated: 3,
        childrenCreated: 4,
        nearDuplicateClusterList: [expectedCluster],
      });
      const service = buildService(repositoryDouble);

      const actual = await service.importTransactions('user-id', buildJsonFile([VALID_IMPORT_ROW]));

      expect(actual).toEqual({
        inserted: 2,
        skippedDuplicates: 1,
        topLevelCategoriesCreated: 3,
        childCategoriesCreated: 4,
        nearDuplicateClusterList: [expectedCluster],
      });
    });
  });

  describe('importTransactions that the repository refuses', () => {
    it('answers a missing category with a conflict that asks for a new preview', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const cause = new ImportCategoryMissingError();
      repositoryDouble.runImport.mockRejectedValue(cause);

      const importing = buildService(repositoryDouble).importTransactions(
        'user-id',
        buildJsonFile([VALID_IMPORT_ROW]),
      );

      await expect(importing).rejects.toBeInstanceOf(ConflictException);
      await expect(importing).rejects.toMatchObject({
        cause,
        response: {
          code: ErrorCode.Conflict,
          message: expect.stringContaining('Preview the file again'),
        },
      });
    });

    it('passes on another error as it is', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const error = new Error('no connection');
      repositoryDouble.runImport.mockRejectedValue(error);

      const importing = buildService(repositoryDouble).importTransactions(
        'user-id',
        buildJsonFile([VALID_IMPORT_ROW]),
      );

      await expect(importing).rejects.toBe(error);
    });
  });

  describe('row validation', () => {
    it.each([
      ['zero amount', { ...VALID_IMPORT_ROW, Amount: 0 }, '"Amount"'],
      ['negative amount', { ...VALID_IMPORT_ROW, Amount: -5 }, '"Amount"'],
      ['non-numeric string amount', { ...VALID_IMPORT_ROW, Amount: 'abc' }, '"Amount"'],
      ['literal NaN amount', { ...VALID_IMPORT_ROW, Amount: 'NaN' }, '"Amount"'],
      ['unknown type', { ...VALID_IMPORT_ROW, Type: 'Transfer' }, '"Type"'],
      ['unparseable date', { ...VALID_IMPORT_ROW, Date: '13/45/2025' }, '"Date"'],
      ['impossible February day', { ...VALID_IMPORT_ROW, Date: '02/30/2025 15:41:17' }, '"Date"'],
      ['non-leap-year February 29th', { ...VALID_IMPORT_ROW, Date: '02/29/2025' }, '"Date"'],
      ['impossible April 31st', { ...VALID_IMPORT_ROW, Date: '04/31/2025' }, '"Date"'],
      ['unknown currency', { ...VALID_IMPORT_ROW, Currency: 'ZZZ' }, '"Currency"'],
      ['empty category', { ...VALID_IMPORT_ROW, Category: '  ' }, '"Category"'],
      ['non-string subcategory', { ...VALID_IMPORT_ROW, Subcategory: 7 }, '"Subcategory"'],
    ])('rejects a row with %s and writes nothing', async (_label, inputRow, expectedFragment) => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      const body = await getBadRequestBody(
        service.importTransactions('user-id', buildJsonFile([inputRow])),
      );

      expect(body['code']).toBe(ErrorCode.ValidationError);
      expect(getRowErrorList(body)[0]).toMatchObject({
        rowNumber: 1,
        message: expect.stringContaining(expectedFragment),
      });
      expect(repositoryDouble.runImport).not.toHaveBeenCalled();
    });

    it.each(WRONG_ROW_LIST)(
      'names the row and the field of $label',
      async ({ row, reason, error }) => {
        const repositoryDouble = buildRepositoryDouble();
        const service = buildService(repositoryDouble);

        const body = await getBadRequestBody(
          service.importTransactions('user-id', buildJsonFile([VALID_IMPORT_ROW, row])),
        );

        expect(getRowErrorList(body)).toEqual([buildRowError({ rowNumber: 2, reason, error })]);
        expect(repositoryDouble.runImport).not.toHaveBeenCalled();
      },
    );

    it('names both date formats in the preview of a CSV with a day that does not exist', async () => {
      const service = buildService(buildRepositoryDouble());

      const body = await getBadRequestBody(
        service.previewImport('user-id', buildCsvFile(['2027-02-29,Food,Expense,10,UAH,'])),
      );

      expect(getRowErrorList(body)).toEqual([buildRowError({ rowNumber: 1, ...DATE_ROW_ERROR })]);
    });

    it.each([{ amount: 0 }, { amount: -5 }, { amount: 0.004 }, { amount: 'abc' }])(
      'says for the amount $amount that the import rounds to two decimal places',
      async ({ amount }) => {
        const service = buildService(buildRepositoryDouble());

        const body = await getBadRequestBody(
          service.importTransactions(
            'user-id',
            buildJsonFile([{ ...VALID_IMPORT_ROW, Amount: amount }]),
          ),
        );

        expect(getRowErrorList(body)).toEqual([
          buildRowError({ rowNumber: 1, ...AMOUNT_ROW_ERROR }),
        ]);
      },
    );

    it('refuses a CSV amount that starts with an apostrophe', async () => {
      const service = buildService(buildRepositoryDouble());

      const body = await getBadRequestBody(
        service.importTransactions('user-id', buildCsvFile(["02/03/2025,Food,Expense,'+5,UAH,"])),
      );

      expect(getRowErrorList(body)).toEqual([buildRowError({ rowNumber: 1, ...AMOUNT_ROW_ERROR })]);
    });

    it('reports row numbers 1-based for a bad row after valid rows', async () => {
      const service = buildService(buildRepositoryDouble());

      const body = await getBadRequestBody(
        service.importTransactions(
          'user-id',
          buildJsonFile([
            VALID_IMPORT_ROW,
            VALID_IMPORT_ROW,
            { ...VALID_IMPORT_ROW, Type: 'Transfer' },
          ]),
        ),
      );

      expect(getRowErrorList(body)).toEqual([buildRowError({ rowNumber: 3, ...TYPE_ROW_ERROR })]);
    });

    it('collects every row error and caps the reported list', async () => {
      const service = buildService(buildRepositoryDouble());
      const badRowCount = 60;
      const badRowList = Array.from({ length: badRowCount }, () => ({
        ...VALID_IMPORT_ROW,
        Amount: 'abc',
      }));

      const body = await getBadRequestBody(
        service.importTransactions('user-id', buildJsonFile(badRowList)),
      );

      const rowErrorList = getRowErrorList(body);
      expect(rowErrorList).toHaveLength(EXPECTED_REPORTED_ROW_ERROR_CAP);
      expect(rowErrorList[0]).toEqual(buildRowError({ rowNumber: 1, ...AMOUNT_ROW_ERROR }));
    });

    it.each([
      { badRowCount: 30, errorCount: 60, listedCount: EXPECTED_REPORTED_ROW_ERROR_CAP },
      { badRowCount: 1, errorCount: 2, listedCount: 2 },
    ])(
      'counts $errorCount errors of $badRowCount rows next to a list of $listedCount',
      async ({ badRowCount, errorCount, listedCount }) => {
        const service = buildService(buildRepositoryDouble());
        const file = buildJsonFile(
          Array.from({ length: badRowCount }, () => ({
            ...VALID_IMPORT_ROW,
            Amount: 'abc',
            Type: 'Transfer',
          })),
        );

        const bodyList = await Promise.all([
          getBadRequestBody(service.importTransactions('user-id', file)),
          getBadRequestBody(service.previewImport('user-id', file)),
        ]);

        bodyList.forEach((body) => {
          expect(getRowErrorList(body)).toHaveLength(listedCount);
          expect(body['details']).toMatchObject({ rowErrorCount: errorCount });
        });
      },
    );

    it('rejects a non-object row', async () => {
      const service = buildService(buildRepositoryDouble());

      const body = await getBadRequestBody(
        service.importTransactions('user-id', buildJsonFile(['not-a-row'])),
      );

      expect(getRowErrorList(body)[0]).toMatchObject({ rowNumber: 1, reason: 'NOT_AN_OBJECT' });
    });
  });

  describe('file validation', () => {
    it.each([
      ['an unsupported extension', buildFile('import.txt', 'Date'), 'Unsupported file format'],
      ['invalid JSON', buildFile('import.json', '{nope'), 'not valid JSON'],
      ['a non-array JSON payload', buildFile('import.json', '{"Date":"x"}'), 'array'],
      ['an empty JSON array', buildJsonFile([]), 'no transaction rows'],
      ['a header-only CSV', buildCsvFile([]), 'no transaction rows'],
      [
        'a CSV missing required headers',
        buildFile('import.csv', 'Date,Category\n02/03/2025,Їжа'),
        'Missing required CSV headers: Type, Amount, Currency',
      ],
    ])('rejects %s with the shared envelope', async (_label, inputFile, expectedFragment) => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);

      const body = await getBadRequestBody(service.importTransactions('user-id', inputFile));

      expect(body['code']).toBe(ErrorCode.ValidationError);
      expect(body['message']).toContain(expectedFragment);
      expect(repositoryDouble.runImport).not.toHaveBeenCalled();
    });

    it.each([
      ['an empty JSON array', buildJsonFile([])],
      ['a header-only CSV', buildCsvFile([])],
    ])(
      'gives the reason of a refused file for %s, in the preview and the import',
      async (_label, inputFile) => {
        const repositoryDouble = buildRepositoryDouble();
        const service = buildService(repositoryDouble);

        const bodyList = await Promise.all([
          getBadRequestBody(service.previewImport('user-id', inputFile)),
          getBadRequestBody(service.importTransactions('user-id', inputFile)),
        ]);

        bodyList.forEach((body) => {
          expect(body).toMatchObject({ code: ErrorCode.ValidationError });
          expect(body['details']).toEqual({ reason: 'NO_TRANSACTIONS' });
        });
        expect(repositoryDouble.runImport).not.toHaveBeenCalled();
      },
    );

    it('gives no reason for a wrong row', async () => {
      const service = buildService(buildRepositoryDouble());
      const inputFile = buildJsonFile([{ ...VALID_IMPORT_ROW, Amount: 'abc' }]);

      const bodyList = await Promise.all([
        getBadRequestBody(service.previewImport('user-id', inputFile)),
        getBadRequestBody(service.importTransactions('user-id', inputFile)),
      ]);

      bodyList.forEach((body) => {
        expect(body['details'] ?? {}).not.toHaveProperty('reason');
      });
    });

    it.each([
      ['a broken JSON file', buildFile('import.json', '{nope'), { reason: 'INVALID_JSON' }],
      ['a JSON object', buildFile('import.json', '{"Date":"x"}'), { reason: 'NOT_A_LIST' }],
      [
        'an open quote',
        buildCsvFile(['02/03/2025,"Food,Expense,1,UAH,']),
        { reason: 'INVALID_CSV' },
      ],
      ['a row with a field too few', buildCsvFile(['02/03/2025,Food']), { reason: 'INVALID_CSV' }],
      [
        'a CSV without two columns',
        buildFile('import.csv', 'Currency,Category,Date\nUAH,Food,02/03/2025'),
        { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
      ],
      [
        'a CSV without any known column',
        buildFile('import.csv', 'a,b\n1,2'),
        {
          reason: 'MISSING_COLUMNS',
          missingColumnList: ['Date', 'Category', 'Type', 'Amount', 'Currency'],
        },
      ],
      [
        'a CSV that lacks a column and has a row more than the limit',
        buildFile(
          'import.csv',
          `Date,Category,Currency\n${'02/03/2025,Food,UAH\n'.repeat(TRANSACTION_IMPORT_MAX_ROWS + SINGLE_ROW)}`,
        ),
        { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
      ],
      [
        'a header without rows that lacks a column',
        buildFile('import.csv', 'Date,Category\n'),
        { reason: 'NO_TRANSACTIONS' },
      ],
      [
        'a row more than the limit',
        buildJsonFile(prepareRowList(TRANSACTION_IMPORT_MAX_ROWS + SINGLE_ROW)),
        { reason: 'TOO_MANY_ROWS' },
      ],
    ])(
      'names the reason for %s, in the preview and the import',
      async (_label, inputFile, expectedDetails) => {
        const repositoryDouble = buildRepositoryDouble();
        const service = buildService(repositoryDouble);

        const bodyList = await Promise.all([
          getBadRequestBody(service.previewImport('user-id', inputFile)),
          getBadRequestBody(service.importTransactions('user-id', inputFile)),
        ]);

        bodyList.forEach((body) => {
          expect(body['code']).toBe(ErrorCode.ValidationError);
          expect(body['details']).toEqual(expectedDetails);
        });
        expect(repositoryDouble.runImport).not.toHaveBeenCalled();
      },
    );

    it('accepts a file with as many rows as the limit', async () => {
      const repositoryDouble = buildRepositoryDouble();
      const service = buildService(repositoryDouble);
      const file = buildJsonFile(prepareRowList(TRANSACTION_IMPORT_MAX_ROWS));

      const preview = await service.previewImport('user-id', file);
      await service.importTransactions('user-id', file);

      expect(preview.totalRows).toBe(TRANSACTION_IMPORT_MAX_ROWS);
      expect(repositoryDouble.runImport).toHaveBeenCalledTimes(SINGLE_CALL);
    });

    it('rejects a file above the row cap', async () => {
      const service = buildService(buildRepositoryDouble());
      const overflowRowList = prepareRowList(TRANSACTION_IMPORT_MAX_ROWS + SINGLE_ROW);

      const body = await getBadRequestBody(
        service.importTransactions('user-id', buildJsonFile(overflowRowList)),
      );

      expect(body['message']).toContain(`maximum is ${TRANSACTION_IMPORT_MAX_ROWS}`);
    });
  });

  describe('previewImport', () => {
    it('reports duplicate and new rows without writing anything', async () => {
      const repositoryDouble = buildRepositoryDouble();
      repositoryDouble.findImportKeySetByUserId.mockResolvedValue(
        new Set(buildImportKeyList([{ ...VALID_IMPORT_ROW, Amount: '1588.29' }])),
      );
      const service = buildService(repositoryDouble);

      const actual = await service.previewImport(
        'user-id',
        buildJsonFile([VALID_IMPORT_ROW, { ...VALID_IMPORT_ROW, Category: 'Транспорт' }]),
      );

      expect(actual).toMatchObject({
        totalRows: PREVIEW_TOTAL_ROWS,
        duplicateRows: SINGLE_ROW,
        newRows: SINGLE_ROW,
        topLevelCategoriesToCreateList: ['Транспорт'],
      });
      expect(repositoryDouble.runImport).not.toHaveBeenCalled();
    });

    it('names the categories of the file that do not exist yet', async () => {
      const repositoryDouble = buildRepositoryDouble();
      repositoryDouble.findCategoryListByUserId.mockResolvedValue([
        { id: 'food-id', name: 'Їжа', type: 'expense', parentId: null },
        { id: 'cafe-id', name: 'Кафе', type: 'expense', parentId: 'food-id' },
      ]);
      const service = buildService(repositoryDouble);

      const actual = await service.previewImport(
        'user-id',
        buildJsonFile([
          VALID_IMPORT_ROW,
          { ...VALID_IMPORT_ROW, Subcategory: 'Продукти' },
          { ...VALID_IMPORT_ROW, Category: 'Транспорт', Subcategory: 'Таксі' },
        ]),
      );

      expect(actual.topLevelCategoriesToCreateList).toEqual(['Транспорт']);
      expect(actual.childCategoriesToCreateList).toEqual(['Продукти', 'Таксі']);
      expect(repositoryDouble.findImportKeySetByUserId).toHaveBeenCalledTimes(SINGLE_CALL);
    });

    it('names a category whose name exists with the other type only', async () => {
      const repositoryDouble = buildRepositoryDouble();
      repositoryDouble.findCategoryListByUserId.mockResolvedValue([
        { id: 'gifts-id', name: 'Gifts', type: 'expense', parentId: null },
        { id: 'family-id', name: 'Family', type: 'expense', parentId: 'gifts-id' },
      ]);
      const service = buildService(repositoryDouble);

      const actual = await service.previewImport(
        'user-id',
        buildJsonFile([
          { ...VALID_IMPORT_ROW, Category: 'Gifts', Subcategory: 'Family', Type: 'Income' },
        ]),
      );

      expect(actual.topLevelCategoriesToCreateList).toEqual(['Gifts']);
      expect(actual.childCategoriesToCreateList).toEqual(['Family']);
    });

    it('names a subcategory once per parent under which it does not exist', async () => {
      const repositoryDouble = buildRepositoryDouble();
      repositoryDouble.findCategoryListByUserId.mockResolvedValue([
        { id: 'food-id', name: 'Food', type: 'expense', parentId: null },
        { id: 'other-id', name: 'Other', type: 'expense', parentId: 'food-id' },
      ]);
      const service = buildService(repositoryDouble);

      const actual = await service.previewImport(
        'user-id',
        buildJsonFile([
          { ...VALID_IMPORT_ROW, Category: 'Food', Subcategory: 'Other' },
          { ...VALID_IMPORT_ROW, Category: 'Transport', Subcategory: 'Other' },
          { ...VALID_IMPORT_ROW, Category: 'Home', Subcategory: 'Other' },
        ]),
      );

      expect(actual.topLevelCategoriesToCreateList).toEqual(['Transport', 'Home']);
      expect(actual.childCategoriesToCreateList).toEqual(['Other', 'Other']);
    });

    it('surfaces near-duplicate category clusters instead of merging them', async () => {
      const service = buildService(buildRepositoryDouble());

      const actual = await service.previewImport(
        'user-id',
        buildJsonFile([VALID_IMPORT_ROW, { ...VALID_IMPORT_ROW, Category: 'їжа' }]),
      );

      expect(actual.nearDuplicateClusterList).toEqual([
        { normalizedKey: 'їжа', rawNameList: ['Їжа', 'їжа'], hasMixedScript: false },
      ]);
    });
  });
});
