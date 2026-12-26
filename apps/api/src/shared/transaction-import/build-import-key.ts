import { hash } from 'node:crypto';

import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';

import type { TransactionType } from '../../database/schemas/enums';
import type { SeedSourceRecord } from './seed.types';

import { convertAmountToString } from './convert-amount';
import { normalizeTransactionType } from './normalize-transaction-type';
import { parseSeedDate } from './parse-seed-date';

const FIELD_SEPARATOR = '\u001f';
const CONTENT_KEY_PREFIX = 'v2:';

export const LEGACY_ROW_INDEX_LIST: readonly number[] = [
  ...Array(TRANSACTION_IMPORT_MAX_ROWS).keys(),
];

export interface ImportContentFields {
  date: string;
  categoryName: string;
  subcategoryName: string;
  type: TransactionType;
  amount: string;
  currency: string;
}

interface BuildLegacyImportKeyOptions {
  record: SeedSourceRecord;
  rowIndex: number;
}

export const buildImportContentFromFields = ({
  date,
  categoryName,
  subcategoryName,
  type,
  amount,
  currency,
}: ImportContentFields): string =>
  [date, categoryName, subcategoryName, type, amount, currency].join(FIELD_SEPARATOR);

export const buildImportContent = (record: SeedSourceRecord): string =>
  buildImportContentFromFields({
    date: parseSeedDate(record.Date),
    categoryName: record.Category,
    subcategoryName: record.Subcategory ?? '',
    type: normalizeTransactionType(record.Type),
    amount: convertAmountToString(record.Amount),
    currency: record.Currency,
  });

export const buildLegacyKeyFromContent = (content: string, rowIndex: number): string =>
  hash('sha256', `${content}${FIELD_SEPARATOR}${rowIndex}`);

export const buildLegacyImportKey = ({ record, rowIndex }: BuildLegacyImportKeyOptions): string =>
  buildLegacyKeyFromContent(buildImportContent(record), rowIndex);

const buildContentKeyPrefix = (content: string): string =>
  `${CONTENT_KEY_PREFIX}${hash('sha256', content)}:`;

export const createImportKeyBuilder = (): ((content: string) => string) => {
  const keyStateByContent = new Map<string, { prefix: string; count: number }>();

  return (content) => {
    const { prefix, count } = keyStateByContent.get(content) ?? {
      prefix: buildContentKeyPrefix(content),
      count: 0,
    };
    keyStateByContent.set(content, { prefix, count: count + 1 });

    return `${prefix}${count}`;
  };
};

export const buildImportKeyList = (recordList: SeedSourceRecord[]): string[] => {
  const buildNextImportKey = createImportKeyBuilder();

  return recordList.map((record) => buildNextImportKey(buildImportContent(record)));
};

export const checkIsLegacyImportKey = (importKey: string): boolean =>
  !importKey.startsWith(CONTENT_KEY_PREFIX);

export const checkIsKeyOfContent = (importKey: string, content: string): boolean =>
  checkIsLegacyImportKey(importKey)
    ? LEGACY_ROW_INDEX_LIST.some(
        (rowIndex) => buildLegacyKeyFromContent(content, rowIndex) === importKey,
      )
    : importKey.startsWith(buildContentKeyPrefix(content));
