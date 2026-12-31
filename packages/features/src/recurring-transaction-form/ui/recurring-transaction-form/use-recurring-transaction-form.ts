import type { DefaultValues } from 'react-hook-form';

import { useLocale } from 'next-intl';
import { useActionState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import { RECURRING_TRANSACTION_MIN_STEP } from '@supertool/config/src/api-limits/recurring-transaction';
import type {
  CategoryResponseDto,
  RecurringTransactionResponseDto,
  RecurringTransactionStatus,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { getTodayDate } from '@supertool/core/src/primitives/date/get-today-date';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateRecurringTransactionAction } from '../../api/create-create-recurring-transaction-action';
import type { UpdateRecurringTransactionAction } from '../../api/create-update-recurring-transaction-action';
import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';
import type { RecurringTransactionFormState } from '../../model/recurring-transaction-form-state';

import { RECURRENCE_INTERVAL } from '../../model/recurrence-interval';
import { recurringTransactionFormResolver } from './recurring-transaction-form-resolver';

const FIELD_NAME_LIST_IN_SCREEN_ORDER = [
  'amount',
  'currency',
  'categoryId',
  'startDate',
  'step',
  'endDate',
] as const;

interface CreateTarget {
  createAction: CreateRecurringTransactionAction;
  defaultCurrency: string | null;
}

interface UpdateTarget {
  updateAction: UpdateRecurringTransactionAction;
  recurringTransaction: RecurringTransactionResponseDto;
  status: RecurringTransactionStatus | undefined;
}

export type RecurringTransactionFormTarget = CreateTarget | UpdateTarget;

interface UseRecurringTransactionFormParams {
  categoryList: CategoryResponseDto[];
  target: RecurringTransactionFormTarget;
}

const prepareCurrency = (
  currency: string | null,
): Pick<DefaultValues<RecurringTransactionFormValues>, 'currency'> =>
  currency !== null && checkIsCurrencyCode(currency) ? { currency } : {};

const getDefaultValues = (
  target: RecurringTransactionFormTarget,
): DefaultValues<RecurringTransactionFormValues> => {
  if ('createAction' in target) {
    return {
      type: TRANSACTION_TYPE.expense,
      amount: '',
      ...prepareCurrency(target.defaultCurrency),
      categoryId: '',
      note: '',
      startDate: getTodayDate(),
      interval: RECURRENCE_INTERVAL.month,
      step: String(RECURRING_TRANSACTION_MIN_STEP),
      endDate: '',
    };
  }

  const { type, amount, currency, categoryId, note, startDate, interval, step, endDate } =
    target.recurringTransaction;

  return {
    type,
    amount,
    ...prepareCurrency(currency),
    categoryId,
    note,
    startDate,
    interval,
    step: String(step),
    endDate: endDate ?? '',
  };
};

export const useRecurringTransactionForm = ({
  categoryList,
  target,
}: UseRecurringTransactionFormParams) => {
  const locale = useLocale();
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    setFocus,
    trigger,
    formState: { errors, isSubmitted },
  } = useForm<RecurringTransactionFormValues>({
    resolver: recurringTransactionFormResolver,
    defaultValues: getDefaultValues(target),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: false,
  });
  const selectedType = useWatch({ control, name: 'type' });

  const handleTypeChange = (type: TransactionType) => {
    setValue('type', type);

    const selectedCategoryId = getValues('categoryId');
    const isCategoryOfType = categoryList.some(
      (category) => category.id === selectedCategoryId && category.type === type,
    );

    if (!isCategoryOfType) {
      setValue('categoryId', '', { shouldValidate: isSubmitted });
    }
  };

  const handleEndDateKeyUp = async (): Promise<void> => {
    if (errors.endDate) {
      await trigger('endDate');
    }
  };

  const [state, submitAction] = useActionState(
    async (
      _previousState: RecurringTransactionFormState,
      values: RecurringTransactionFormValues,
    ): Promise<RecurringTransactionFormState> =>
      requestAction(async () =>
        'createAction' in target
          ? target.createAction({ values, locale })
          : target.updateAction({
              id: target.recurringTransaction.id,
              values,
              status: target.status,
              locale,
            }),
      ),
    INITIAL_ACTION_STATE,
  );
  const { visibleState, dismissMessage } = useDismissibleState(state);
  const [isPending, startTransition] = useTransition();

  const handleValidSubmit = (values: RecurringTransactionFormValues) => {
    startTransition(() => {
      submitAction(values);
    });
  };

  return {
    register,
    control,
    errors,
    selectedType,
    isPending,
    visibleState,
    dismissMessage,
    submitForm: handleSubmit(handleValidSubmit, (submitErrors) => {
      const firstWrongName = FIELD_NAME_LIST_IN_SCREEN_ORDER.find((name) => submitErrors[name]);

      if (firstWrongName !== undefined) {
        setFocus(firstWrongName);
      }
    }),
    handleTypeChange,
    handleEndDateKeyUp,
  };
};
