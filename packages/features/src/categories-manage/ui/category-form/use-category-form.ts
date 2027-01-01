import { zodResolver } from '@hookform/resolvers/zod';
import { useActionState, useCallback, useEffect, useMemo, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateCategoryAction } from '../../api/create-create-category-action';
import type { UpdateCategoryAction } from '../../api/create-update-category-action';
import type { CategoryFormValues, CategoryInput } from '../../model/category-form-schema';
import type { CategoryFormState } from '../../model/category-form-state';
import type { LimitSource } from '../../model/monthly-limit';

import { categoryFormSchema } from '../../model/category-form-schema';
import { checkHasChildren, getParentCandidateList } from '../../model/category-parents';
import { getLimitChange } from '../../model/monthly-limit';

interface CreateTarget {
  createAction: CreateCategoryAction;
}

interface UpdateTarget {
  updateAction: UpdateCategoryAction;
  category: CategoryResponseDto;
}

export type CategoryFormTarget = CreateTarget | UpdateTarget;

interface UseCategoryFormParams {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
  target: CategoryFormTarget;
  onSuccess: () => void;
}

const getDefaultValues = (category: CategoryResponseDto | null): CategoryFormValues =>
  category === null
    ? { name: '', type: TRANSACTION_TYPE.expense, parentId: '', monthlyLimit: '' }
    : {
        name: category.name,
        type: category.type,
        parentId: category.parentId ?? '',
        monthlyLimit: category.monthlyLimit?.amount ?? '',
      };

const getLimitSource = (
  category: CategoryResponseDto | null,
  defaultCurrency: string | null,
): LimitSource => ({
  storedLimit: category?.monthlyLimit ?? null,
  defaultCurrency:
    defaultCurrency !== null && checkIsCurrencyCode(defaultCurrency) ? defaultCurrency : null,
});

const useCategoryFields = (category: CategoryResponseDto | null) => {
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: getDefaultValues(category),
    mode: 'onBlur',
  });

  const selectedType = useWatch({ control, name: 'type' });

  const removeParentOfOtherType = (nextType: string): void => {
    if (nextType !== getValues('type')) {
      setValue('parentId', '');
    }
  };

  return { register, handleSubmit, control, errors, selectedType, removeParentOfOtherType };
};

export const useCategoryForm = ({
  categoryList,
  defaultCurrency,
  target,
  onSuccess,
}: UseCategoryFormParams) => {
  const category = 'category' in target ? target.category : null;
  const limitSource = useMemo(
    () => getLimitSource(category, defaultCurrency),
    [category, defaultCurrency],
  );
  const { selectedType, ...fields } = useCategoryFields(category);

  const parentOptionList = useMemo(
    () =>
      getParentCandidateList({ categoryList, category, type: selectedType }).map((candidate) => ({
        value: candidate.id,
        label: candidate.name,
      })),
    [categoryList, selectedType, category],
  );

  const [state, submitAction] = useActionState(
    async (_previousState: CategoryFormState, values: CategoryInput): Promise<CategoryFormState> =>
      requestAction(async () =>
        'category' in target
          ? target.updateAction({ id: target.category.id, values })
          : target.createAction(values),
      ),
    INITIAL_ACTION_STATE,
  );
  const { visibleState, dismissMessage } = useDismissibleState(state);

  const [isPending, startTransition] = useTransition();

  const handleFormSubmit = useCallback(
    (values: CategoryFormValues) => {
      const { monthlyLimit: _typedLimit, ...input } = values;
      const monthlyLimit = getLimitChange({ values, ...limitSource });

      startTransition(() => {
        submitAction(monthlyLimit === undefined ? input : { ...input, monthlyLimit });
      });
    },
    [submitAction, startTransition, limitSource],
  );

  useEffect(() => {
    if (state.status === 'success') {
      onSuccess();
    }
  }, [state.status, onSuccess]);

  return {
    ...fields,
    isEditing: category !== null,
    isParentLocked: category !== null && checkHasChildren(category, categoryList),
    isPending,
    visibleState,
    limitSource,
    parentOptionList,
    dismissMessage,
    handleFormSubmit,
  };
};
