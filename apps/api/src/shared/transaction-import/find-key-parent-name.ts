import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';

import type { ImportKeyFields } from './build-import-key';

import { buildImportKeyFromFields } from './build-import-key';

interface FindKeyParentNameOptions extends Omit<ImportKeyFields, 'categoryName' | 'rowIndex'> {
  importKey: string;
  currentParentName: string;
  parentNameList: string[];
}

const ROW_INDEX_LIST = [...Array(TRANSACTION_IMPORT_MAX_ROWS).keys()];

export const findKeyParentName = ({
  importKey,
  currentParentName,
  parentNameList,
  ...fields
}: FindKeyParentNameOptions): string | undefined =>
  [...new Set([currentParentName, ...parentNameList])].find((categoryName) =>
    ROW_INDEX_LIST.some(
      (rowIndex) => buildImportKeyFromFields({ ...fields, categoryName, rowIndex }) === importKey,
    ),
  );
