import type { TransactionType } from '../../database/schemas/enums';

const TRANSACTION_TYPE_BY_SOURCE_TYPE: ReadonlyMap<string, TransactionType> = new Map([
  ['Expense', 'expense'],
  ['Income', 'income'],
]);

export const normalizeTransactionType = (sourceType: string): TransactionType => {
  const type = TRANSACTION_TYPE_BY_SOURCE_TYPE.get(sourceType);

  if (type === undefined) {
    throw new Error(`Unknown transaction type: "${sourceType}"`);
  }

  return type;
};
