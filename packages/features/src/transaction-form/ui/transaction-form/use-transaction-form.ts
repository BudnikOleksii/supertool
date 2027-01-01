import type { DefaultValues, FieldErrors } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';

import type { TransactionFormValues } from '../../model/transaction-form-schema';
import type { TransactionFormTarget } from './use-transaction-save';

import { transactionFormSchema } from '../../model/transaction-form-schema';
import { useNextTransaction } from './use-next-transaction';
import { useTransactionSave } from './use-transaction-save';

const FIELD_NAME_LIST_IN_SCREEN_ORDER = ['amount', 'currency', 'categoryId', 'date'] as const;

export type FieldNameInScreenOrder = (typeof FIELD_NAME_LIST_IN_SCREEN_ORDER)[number];

interface UseTransactionFormParams {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
  target: TransactionFormTarget;
}

const getPrefillValues = (
  source: TransactionResponseDto,
  date: string,
): DefaultValues<TransactionFormValues> => ({
  type: source.type,
  amount: source.amount,
  categoryId: source.categoryId,
  date,
  note: source.note,
  ...(checkIsCurrencyCode(source.currency) ? { currency: source.currency } : {}),
});

const getDefaultValues = (
  defaultCurrency: string | null,
  target: TransactionFormTarget,
): DefaultValues<TransactionFormValues> => {
  if ('transaction' in target) {
    return getPrefillValues(target.transaction, target.transaction.date);
  }

  if (target.copyFrom) {
    return getPrefillValues(target.copyFrom, getTodayDate());
  }

  return {
    type: TRANSACTION_TYPE.expense,
    amount: '',
    categoryId: '',
    date: getTodayDate(),
    note: '',
    ...(defaultCurrency && checkIsCurrencyCode(defaultCurrency)
      ? { currency: defaultCurrency }
      : {}),
  };
};

export const useTransactionForm = ({
  categoryList,
  defaultCurrency,
  view,
  listQuery,
  target,
}: UseTransactionFormParams) => {
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    setFocus,
    reset,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: getDefaultValues(defaultCurrency, target),
    mode: 'onBlur',
    shouldFocusError: false,
  });

  const selectedType = useWatch({ control, name: 'type' });

  const validCategoryIdSet = useMemo(
    () =>
      new Set(
        categoryList
          .filter((category) => category.type === selectedType)
          .map((category) => category.id),
      ),
    [categoryList, selectedType],
  );

  useEffect(() => {
    const selectedCategoryId = getValues('categoryId');

    if (selectedCategoryId !== '' && !validCategoryIdSet.has(selectedCategoryId)) {
      setValue('categoryId', '');
    }
  }, [validCategoryIdSet, getValues, setValue]);

  const { state, visibleState, isPending, dismissMessage, handleFormSubmit } = useTransactionSave({
    view,
    listQuery,
    target,
  });
  const { statusRef, amountField } = useNextTransaction({ state, register, getValues, reset });

  return {
    register,
    statusRef,
    amountField,
    handleSubmit,
    control,
    errors,
    isEditing: 'transaction' in target,
    isPending,
    visibleState,
    selectedType,
    dismissMessage,
    handleFormSubmit,
    handleInvalidSubmit: (submitErrors: FieldErrors<TransactionFormValues>) => {
      const firstWrongName = FIELD_NAME_LIST_IN_SCREEN_ORDER.find((name) => submitErrors[name]);

      if (firstWrongName !== undefined) {
        setFocus(firstWrongName);
      }
    },
  };
};
