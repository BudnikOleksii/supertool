import type { DefaultValues } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale } from 'next-intl';
import { useActionState, useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';

import type { CreateTransactionAction } from '../../api/create-create-transaction-action';
import type { UpdateTransactionAction } from '../../api/create-update-transaction-action';
import type { TransactionFormValues } from '../../model/transaction-form-schema';

import { transactionFormSchema } from '../../model/transaction-form-schema';

interface CreateTarget {
  createAction: CreateTransactionAction;
  copyFrom?: TransactionResponseDto | undefined;
}

interface UpdateTarget {
  updateAction: UpdateTransactionAction;
  transaction: TransactionResponseDto;
}

export type TransactionFormTarget = CreateTarget | UpdateTarget;

interface UseTransactionFormParams {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
  view: TransactionViewParams;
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

const useDismissibleState = (state: ActionState) => {
  const [dismissedState, setDismissedState] = useState<ActionState>(INITIAL_ACTION_STATE);
  const visibleState = state === dismissedState ? INITIAL_ACTION_STATE : state;

  const dismissMessage = useCallback(() => {
    setDismissedState(state);
  }, [state]);

  return { visibleState, dismissMessage };
};

export const useTransactionForm = ({
  categoryList,
  defaultCurrency,
  view,
  target,
}: UseTransactionFormParams) => {
  const locale = useLocale();
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: getDefaultValues(defaultCurrency, target),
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
      'transaction' in target
        ? target.updateAction({ id: target.transaction.id, values, view, locale })
        : target.createAction({ values, view, locale }),
    INITIAL_ACTION_STATE,
  );
  const { visibleState, dismissMessage } = useDismissibleState(state);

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
    isEditing: 'transaction' in target,
    isPending,
    visibleState,
    selectedType,
    dismissMessage,
    handleFormSubmit,
  };
};
