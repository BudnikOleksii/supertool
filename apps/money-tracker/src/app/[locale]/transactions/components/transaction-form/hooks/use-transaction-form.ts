import type { DefaultValues } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale } from 'next-intl';
import { useActionState, useCallback, useEffect, useMemo, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';

import type { TransactionFormValues } from '../../../constants/transaction-form-schema';

import { createTransaction } from '../../../../../../actions/create-transaction';
import { updateTransaction } from '../../../../../../actions/update-transaction';
import { transactionFormSchema } from '../../../constants/transaction-form-schema';

interface UseTransactionFormParams {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
  transaction?: TransactionResponseDto | undefined;
  copyFrom?: TransactionResponseDto | undefined;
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
  transaction: TransactionResponseDto | undefined,
  copyFrom: TransactionResponseDto | undefined,
): DefaultValues<TransactionFormValues> => {
  if (transaction) {
    return getPrefillValues(transaction, transaction.date);
  }

  if (copyFrom) {
    return getPrefillValues(copyFrom, getTodayDate());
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
  transaction,
  copyFrom,
}: UseTransactionFormParams) => {
  const locale = useLocale();
  const isEditing = transaction !== undefined;

  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: getDefaultValues(defaultCurrency, transaction, copyFrom),
    mode: 'onBlur',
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

  const [state, submitAction] = useActionState(
    async (_previousState: ActionState, values: TransactionFormValues): Promise<ActionState> =>
      isEditing
        ? updateTransaction(transaction.id, values, locale)
        : createTransaction(values, locale),
    INITIAL_ACTION_STATE,
  );

  const [isPending, startTransition] = useTransition();

  const handleFormSubmit = useCallback(
    (values: TransactionFormValues) => {
      startTransition(() => {
        submitAction(values);
      });
    },
    [submitAction, startTransition],
  );

  return {
    register,
    handleSubmit,
    control,
    errors,
    isEditing,
    isPending,
    state,
    selectedType,
    handleFormSubmit,
  };
};
