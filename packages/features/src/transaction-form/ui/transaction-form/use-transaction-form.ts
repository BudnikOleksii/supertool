import type { DefaultValues, FieldErrors } from 'react-hook-form';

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
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateTransactionAction } from '../../api/create-create-transaction-action';
import type { UpdateTransactionAction } from '../../api/create-update-transaction-action';
import type { TransactionFormValues } from '../../model/transaction-form-schema';

import { parseListPeriod } from '../../model/parse-list-period';
import { transactionFormSchema } from '../../model/transaction-form-schema';

const FIELD_NAME_LIST_IN_SCREEN_ORDER = ['amount', 'currency', 'categoryId', 'date'] as const;

export type FieldNameInScreenOrder = (typeof FIELD_NAME_LIST_IN_SCREEN_ORDER)[number];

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
  const locale = useLocale();
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    setFocus,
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

  const [state, submitAction] = useActionState(
    async (_previousState: ActionState, values: TransactionFormValues): Promise<ActionState> => {
      const input = { values, view, listPeriod: parseListPeriod(listQuery), locale };

      return requestAction(async () =>
        'transaction' in target
          ? target.updateAction({ id: target.transaction.id, ...input })
          : target.createAction(input),
      );
    },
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
    handleInvalidSubmit: (submitErrors: FieldErrors<TransactionFormValues>) => {
      const firstWrongName = FIELD_NAME_LIST_IN_SCREEN_ORDER.find((name) => submitErrors[name]);

      if (firstWrongName !== undefined) {
        setFocus(firstWrongName);
      }
    },
  };
};
