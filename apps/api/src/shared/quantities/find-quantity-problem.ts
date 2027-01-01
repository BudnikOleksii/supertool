import { Decimal } from 'decimal.js';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';

interface QuantityRule {
  kind: string;
  min: number;
  max: number;
  maxDecimals: number;
}

const QUANTITY_RULE_BY_MEASURE: Readonly<Record<DishMeasure, QuantityRule>> = {
  [DISH_MEASURE.portion]: {
    kind: `a number with at most ${DIARY_PORTIONS_MAX_DECIMALS} decimals`,
    min: DIARY_MIN_PORTIONS,
    max: DIARY_MAX_PORTIONS,
    maxDecimals: DIARY_PORTIONS_MAX_DECIMALS,
  },
  [DISH_MEASURE.hundredGrams]: {
    kind: 'a whole number',
    min: DIARY_MIN_GRAMS,
    max: DIARY_MAX_GRAMS,
    maxDecimals: 0,
  },
};

interface FindQuantityProblemInput {
  measure: DishMeasure;
  quantity: number;
  fieldName?: string;
}

export const findQuantityProblem = ({
  measure,
  quantity,
  fieldName = 'quantity',
}: FindQuantityProblemInput): string | null => {
  const { kind, min, max, maxDecimals } = QUANTITY_RULE_BY_MEASURE[measure];
  const isAllowed =
    quantity >= min && quantity <= max && new Decimal(quantity).decimalPlaces() <= maxDecimals;

  return isAllowed ? null : `${fieldName} must be ${kind} from ${min} to ${max}`;
};
