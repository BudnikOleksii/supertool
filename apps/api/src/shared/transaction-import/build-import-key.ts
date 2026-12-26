import { createHash } from 'node:crypto';

import type { TransactionType } from '../../database/schemas/enums';
import type { SeedSourceRecord } from './seed.types';

import { convertAmountToString } from './convert-amount';
import { normalizeTransactionType } from './normalize-transaction-type';
import { parseSeedDate } from './parse-seed-date';

const FIELD_SEPARATOR = '\u001f';

export interface ImportKeyFields {
  date: string;
  categoryName: string;
  subcategoryName: string;
  type: TransactionType;
  amount: string;
  currency: string;
  rowIndex: number;
}

interface BuildImportKeyOptions {
  record: SeedSourceRecord;
  rowIndex: number;
}

export const buildImportKeyFromFields = ({
  date,
  categoryName,
  subcategoryName,
  type,
  amount,
  currency,
  rowIndex,
}: ImportKeyFields): string => {
  const fieldList = [date, categoryName, subcategoryName, type, amount, currency, String(rowIndex)];

  return createHash('sha256').update(fieldList.join(FIELD_SEPARATOR)).digest('hex');
};

export const buildImportKey = ({ record, rowIndex }: BuildImportKeyOptions): string =>
  buildImportKeyFromFields({
    date: parseSeedDate(record.Date),
    categoryName: record.Category,
    subcategoryName: record.Subcategory ?? '',
    type: normalizeTransactionType(record.Type),
    amount: convertAmountToString(record.Amount),
    currency: record.Currency,
    rowIndex,
  });
