import { hash } from 'node:crypto';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import type { SeedDataDir } from '../../../test/helpers/seed-data-dir';

import { VALID_IMPORT_ROW, WRONG_ROW_LIST } from '../../../test/helpers/import-rows';
import { createSeedDataDir } from '../../../test/helpers/seed-data-dir';
import { buildImportKeyList } from '../../shared/transaction-import/build-import-key';
import { loadSeedData } from './load-seed-data';

const REPOSITORY_DATA_DIR = resolve(process.cwd(), 'src/database/data');
const REPOSITORY_RECORD_COUNT = 1880;
const REPOSITORY_IMPORT_KEYS_DIGEST =
  '6aadd8ef55486f53d2d76655c170de7da6983b012b34ea3fd3d0974ee2750b26';
const SEED_DATA_FILE_NAME = 'transactions-02.03.25.json';
const WRONG_ROW_COUNT = 51;

let seedDataDir: SeedDataDir | undefined = undefined;

const loadContent = async (content: unknown) => {
  seedDataDir = await createSeedDataDir(content);

  return loadSeedData(seedDataDir.dataDir);
};

const getLoadError = async (content: unknown): Promise<string> => {
  const caught: unknown = await loadContent(content).then(
    () => undefined,
    (error: unknown) => error,
  );

  if (!(caught instanceof Error)) {
    throw new Error('expected the seed file to be refused');
  }

  return caught.message;
};

afterEach(async () => {
  await seedDataDir?.remove();
  seedDataDir = undefined;
});

describe('loadSeedData', () => {
  it('loads the seed file of the repository with the same content and keys as before the check', () => {
    const recordList = loadSeedData(REPOSITORY_DATA_DIR);

    expect(recordList).toHaveLength(REPOSITORY_RECORD_COUNT);
    expect(hash('sha256', buildImportKeyList(recordList).join('\n'))).toBe(
      REPOSITORY_IMPORT_KEYS_DIGEST,
    );
  });

  it.each(WRONG_ROW_LIST)('names the file, the row and the field of $label', async (wrongRow) => {
    const message = await getLoadError([VALID_IMPORT_ROW, wrongRow.row]);

    const [firstLine, ...rowErrorList] = message.split('\n');
    expect(firstLine).toContain(SEED_DATA_FILE_NAME);
    expect(rowErrorList).toEqual([`Row 2: ${wrongRow.error}`]);
  });

  it('names every wrong row, without the limit of an import', async () => {
    const message = await getLoadError(
      Array.from({ length: WRONG_ROW_COUNT }, () => ({ ...VALID_IMPORT_ROW, Type: 'Transfer' })),
    );

    expect(message.match(/^Row \d+:/gmu)).toEqual(
      Array.from({ length: WRONG_ROW_COUNT }, (_row, index) => `Row ${index + 1}:`),
    );
  });

  it('refuses a file that is not an array and names it', async () => {
    const message = await getLoadError(VALID_IMPORT_ROW);

    expect(message).toContain(SEED_DATA_FILE_NAME);
    expect(message).toContain('must contain an array of transaction rows');
  });

  it('loads a type in lower case as the type it names', async () => {
    const recordList = await loadContent([{ ...VALID_IMPORT_ROW, Type: 'income' }]);

    expect(recordList).toEqual([{ ...VALID_IMPORT_ROW, Type: 'Income', Amount: '1588.29' }]);
  });
});
