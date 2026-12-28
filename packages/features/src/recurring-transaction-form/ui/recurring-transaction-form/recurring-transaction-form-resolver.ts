import type { Resolver, ResolverOptions } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';

import { recurringTransactionFormSchema } from '../../model/recurring-transaction-form-schema';

const INCOMPLETE_DATE = 'incomplete';

const resolveValues = zodResolver(recurringTransactionFormSchema);

const checkIsHalfTyped = (
  fieldName: keyof RecurringTransactionFormValues,
  { fields }: ResolverOptions<RecurringTransactionFormValues>,
): boolean => {
  const element = fields[fieldName]?.ref;

  return element instanceof HTMLInputElement && element.validity.badInput;
};

export const recurringTransactionFormResolver: Resolver<RecurringTransactionFormValues> = async (
  values,
  context,
  options,
) =>
  resolveValues(
    checkIsHalfTyped('endDate', options) ? { ...values, endDate: INCOMPLETE_DATE } : values,
    context,
    options,
  );
