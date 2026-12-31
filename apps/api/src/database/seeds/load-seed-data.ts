import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SeedSourceRecord } from '../../shared/transaction-import/seed.types';

import { parseImportRows } from '../../shared/transaction-import/parse-import-rows';

export const SEED_DATA_FILE_NAME = 'transactions-02.03.25.json';

export const loadSeedData = (dataDir: string): SeedSourceRecord[] => {
  const filePath = join(dataDir, SEED_DATA_FILE_NAME);
  const rawRowList: unknown = JSON.parse(readFileSync(filePath, 'utf8'));

  if (!Array.isArray(rawRowList)) {
    throw new Error(`Seed file ${filePath} must contain an array of transaction rows`);
  }

  const { recordList, rowErrorList } = parseImportRows(rawRowList);

  if (rowErrorList.length > 0) {
    const messageList = rowErrorList.map(({ message }) => message);

    throw new Error([`Seed file ${filePath} has wrong rows:`, ...messageList].join('\n'));
  }

  return recordList;
};
