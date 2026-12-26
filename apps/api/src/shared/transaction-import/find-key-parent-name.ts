import type { ImportContentFields } from './build-import-key';

import { buildImportContentFromFields, checkIsKeyOfContent } from './build-import-key';

interface FindKeyParentNameOptions extends Omit<ImportContentFields, 'categoryName'> {
  importKey: string;
  currentParentName: string;
  parentNameList: string[];
}

export const findKeyParentName = ({
  importKey,
  currentParentName,
  parentNameList,
  ...fields
}: FindKeyParentNameOptions): string | undefined =>
  [...new Set([currentParentName, ...parentNameList])].find((categoryName) =>
    checkIsKeyOfContent(importKey, buildImportContentFromFields({ ...fields, categoryName })),
  );
