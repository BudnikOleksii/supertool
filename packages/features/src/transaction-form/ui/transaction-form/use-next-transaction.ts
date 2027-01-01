import type { UseFormReturn } from 'react-hook-form';

import { useLayoutEffect, useRef } from 'react';

import type { TransactionFormValues } from '../../model/transaction-form-schema';
import type { TransactionFormState } from '../../model/transaction-form-state';

interface UseNextTransactionParams extends Pick<
  UseFormReturn<TransactionFormValues>,
  'register' | 'getValues' | 'reset'
> {
  result: TransactionFormState;
}

export const useNextTransaction = ({
  result,
  register,
  getValues,
  reset,
}: UseNextTransactionParams) => {
  const statusRef = useRef<HTMLDivElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const amountField = register('amount');

  useLayoutEffect(() => {
    if (result.status !== 'saved') {
      return;
    }

    const { type, currency, date } = getValues();
    reset({ type, currency, date, amount: '', categoryId: '', note: '' });
    amountInputRef.current?.focus();
    statusRef.current?.scrollIntoView({ block: 'nearest' });
  }, [result, getValues, reset]);

  return {
    statusRef,
    amountField: {
      ...amountField,
      ref: (element: HTMLInputElement | null) => {
        amountField.ref(element);
        amountInputRef.current = element;
      },
    },
  };
};
