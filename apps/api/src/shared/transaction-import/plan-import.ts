import type { SeedSourceRecord } from './seed.types';

import {
  buildImportContent,
  buildLegacyKeyFromContent,
  checkIsLegacyImportKey,
  createImportKeyBuilder,
  LEGACY_ROW_INDEX_LIST,
} from './build-import-key';

export interface PlannedRow {
  record: SeedSourceRecord;
  rowIndex: number;
  importKey: string;
  isKnown: boolean;
}

interface PlanImportOptions {
  recordList: SeedSourceRecord[];
  existingImportKeySet: ReadonlySet<string>;
}

interface CountLegacyRowsOptions {
  content: string;
  rowIndexList: number[];
  legacyImportKeySet: ReadonlySet<string>;
}

const countLegacyRows = ({
  content,
  rowIndexList,
  legacyImportKeySet,
}: CountLegacyRowsOptions): number => {
  let legacyRowCount = 0;

  for (const rowIndex of new Set([...rowIndexList, ...LEGACY_ROW_INDEX_LIST])) {
    if (legacyImportKeySet.has(buildLegacyKeyFromContent(content, rowIndex))) {
      legacyRowCount += 1;
    }
    if (legacyRowCount === rowIndexList.length) {
      break;
    }
  }

  return legacyRowCount;
};

const groupRowIndexesByContent = (
  rowList: { content: string; rowIndex: number }[],
): Map<string, number[]> => {
  const rowIndexListByContent = new Map<string, number[]>();
  rowList.forEach(({ content, rowIndex }) => {
    const rowIndexList = rowIndexListByContent.get(content) ?? [];
    rowIndexList.push(rowIndex);
    rowIndexListByContent.set(content, rowIndexList);
  });

  return rowIndexListByContent;
};

const findLegacyRowIndexes = (
  rowIndexListByContent: Map<string, number[]>,
  legacyImportKeySet: ReadonlySet<string>,
): Set<number> => {
  if (legacyImportKeySet.size === 0) {
    return new Set();
  }

  return new Set(
    [...rowIndexListByContent].flatMap(([content, rowIndexList]) =>
      rowIndexList.slice(0, countLegacyRows({ content, rowIndexList, legacyImportKeySet })),
    ),
  );
};

export const planImport = ({
  recordList,
  existingImportKeySet,
}: PlanImportOptions): PlannedRow[] => {
  const buildNextImportKey = createImportKeyBuilder();
  const rowList = recordList.map((record, rowIndex) => {
    const content = buildImportContent(record);

    return { record, rowIndex, content, importKey: buildNextImportKey(content) };
  });
  const legacyRowIndexSet = findLegacyRowIndexes(
    groupRowIndexesByContent(
      rowList.filter(({ importKey }) => !existingImportKeySet.has(importKey)),
    ),
    new Set([...existingImportKeySet].filter(checkIsLegacyImportKey)),
  );

  return rowList.map(({ record, rowIndex, importKey }) => ({
    record,
    rowIndex,
    importKey,
    isKnown: existingImportKeySet.has(importKey) || legacyRowIndexSet.has(rowIndex),
  }));
};
