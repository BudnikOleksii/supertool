import type { CurrencyCode } from '@supertool/config/src/api-limits/currency';
import type { MonthlyLimitDto } from '@supertool/core/src/api-contract/types.gen';
import { normalizeAmount } from '@supertool/core/src/primitives/money/normalize-amount';

import type { CategoryFormValues } from './category-form-schema';

import { checkCanHaveLimit, limitAmountSchema } from './category-form-schema';

export interface LimitSource {
  storedLimit: MonthlyLimitDto | null;
  defaultCurrency: CurrencyCode | null;
}

interface LimitCurrencyParams extends LimitSource {
  text: string;
}

interface LimitChangeParams extends LimitSource {
  values: CategoryFormValues;
}

const checkIsStoredAmount = (text: string, storedLimit: MonthlyLimitDto): boolean =>
  limitAmountSchema.safeParse(text).data === normalizeAmount(storedLimit.amount);

export const getLimitCurrency = ({
  text,
  storedLimit,
  defaultCurrency,
}: LimitCurrencyParams): CurrencyCode | null =>
  storedLimit !== null && (defaultCurrency === null || checkIsStoredAmount(text, storedLimit))
    ? storedLimit.currency
    : defaultCurrency;

export const getLimitChange = ({
  values,
  storedLimit,
  defaultCurrency,
}: LimitChangeParams): MonthlyLimitDto | null | undefined => {
  if (!checkCanHaveLimit(values) || defaultCurrency === null) {
    return undefined;
  }

  if (storedLimit !== null && checkIsStoredAmount(values.monthlyLimit, storedLimit)) {
    return undefined;
  }

  const amount = limitAmountSchema.safeParse(values.monthlyLimit).data;

  if (amount !== undefined) {
    return { amount, currency: defaultCurrency };
  }

  return storedLimit === null ? undefined : null;
};
