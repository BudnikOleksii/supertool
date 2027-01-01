import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const MONTHLY_LIMIT_RESULT = {
  left: 'left',
  over: 'over',
} as const;

export type MonthlyLimitResult = ObjectValuesUnion<typeof MONTHLY_LIMIT_RESULT>;
