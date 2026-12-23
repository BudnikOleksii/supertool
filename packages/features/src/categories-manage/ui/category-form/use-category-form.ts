import { zodResolver } from '@hookform/resolvers/zod';
import { useActionState, useCallback, useEffect, useMemo, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { getDescendantIdSet } from '@supertool/entities/src/category/model/category-hierarchy';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';

import type { CreateCategoryAction } from '../../api/create-create-category-action';
import type { UpdateCategoryAction } from '../../api/create-update-category-action';
import type { CategoryFormValues } from '../../model/category-form-schema';

import { categoryFormSchema } from '../../model/category-form-schema';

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
  target: CategoryFormTarget;
  onSuccess: () => void;
}

const getDefaultValues = (category: CategoryResponseDto | null): CategoryFormValues =>
  category === null
    ? { name: '', type: TRANSACTION_TYPE.expense, parentId: '' }
    : { name: category.name, type: category.type, parentId: category.parentId ?? '' };

export const useCategoryForm = ({ categoryList, target, onSuccess }: UseCategoryFormParams) => {
  const category = 'category' in target ? target.category : null;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: getDefaultValues(category),
    mode: 'onBlur',
  });

  const selectedType = useWatch({ control, name: 'type' });

  const parentOptionList = useMemo(() => {
    const descendantIdSet = category ? getDescendantIdSet(categoryList, category.id) : new Set();

    return categoryList
      .filter(
        (candidate) =>
          candidate.type === selectedType &&
          candidate.id !== category?.id &&
          !descendantIdSet.has(candidate.id),
      )
      .map((candidate) => ({ value: candidate.id, label: candidate.name }));
  }, [categoryList, selectedType, category]);

  const [state, submitAction] = useActionState(
    async (_previousState: ActionState, values: CategoryFormValues): Promise<ActionState> =>
      'category' in target
        ? target.updateAction({ id: target.category.id, values })
        : target.createAction(values),
    INITIAL_ACTION_STATE,
  );

  const [isPending, startTransition] = useTransition();

  const handleFormSubmit = useCallback(
    (values: CategoryFormValues) => {
      startTransition(() => {
        submitAction(values);
      });
    },
    [submitAction, startTransition],
  );

  useEffect(() => {
    if (state.status === 'success') {
      onSuccess();
    }
  }, [state.status, onSuccess]);

  return {
    register,
    handleSubmit,
    control,
    errors,
    isEditing: category !== null,
    isPending,
    state,
    parentOptionList,
    handleFormSubmit,
  };
};
