import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const RECURRING_TRANSACTION_MIN_STEP = 1;

export const RECURRING_TRANSACTION_MAX_STEP = 99;

export const RECURRING_TRANSACTION_REFUSAL_REASON = {
  categoryTypeMismatch: 'CATEGORY_TYPE_MISMATCH',
  noDateLeft: 'NO_DATE_LEFT',
} as const;

export type RecurringTransactionRefusalReason = ObjectValuesUnion<
  typeof RECURRING_TRANSACTION_REFUSAL_REASON
>;

export const RECURRING_TRANSACTION_STATUS = {
  active: 'active',
  paused: 'paused',
  finished: 'finished',
} as const;

export type RecurringTransactionStatus = ObjectValuesUnion<typeof RECURRING_TRANSACTION_STATUS>;

export const RECURRING_TRANSACTION_STATUS_LIST = Object.values(RECURRING_TRANSACTION_STATUS);
