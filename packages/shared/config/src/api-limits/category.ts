import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const CATEGORY_DELETE_REFUSAL_REASON = {
  subcategoryNameTaken: 'SUBCATEGORY_NAME_TAKEN',
} as const;

export type CategoryDeleteRefusalReason = ObjectValuesUnion<typeof CATEGORY_DELETE_REFUSAL_REASON>;

export const CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON = {
  currencyNotDefault: 'LIMIT_CURRENCY_NOT_DEFAULT',
} as const;

export type CategoryMonthlyLimitRefusalReason = ObjectValuesUnion<
  typeof CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON
>;
