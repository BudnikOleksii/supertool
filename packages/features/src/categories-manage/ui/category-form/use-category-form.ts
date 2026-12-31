import { zodResolver } from '@hookform/resolvers/zod';
import { useActionState, useCallback, useEffect, useMemo, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useDismissibleState } from '@supertool/lib/src/action-state/use-dismissible-state';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';

import type { CreateCategoryAction } from '../../api/create-create-category-action';
import type { UpdateCategoryAction } from '../../api/create-update-category-action';
import type { CategoryFormValues } from '../../model/category-form-schema';

import { categoryFormSchema } from '../../model/category-form-schema';
import { checkHasChildren, getParentCandidateList } from '../../model/category-parents';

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

export const useCategoryForm = ({ categoryList, target, onSuccess }: UseCategoryFormParams) => {
  const category = 'category' in target ? target.category : null;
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
    async (_previousState: ActionState, values: CategoryFormValues): Promise<ActionState> =>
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
    ...fields,
    isEditing: category !== null,
    isParentLocked: category !== null && checkHasChildren(category, categoryList),
    isPending,
    visibleState,
    parentOptionList,
    dismissMessage,
    handleFormSubmit,
  };
};
