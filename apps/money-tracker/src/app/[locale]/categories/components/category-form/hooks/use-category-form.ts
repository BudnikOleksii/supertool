import { zodResolver } from '@hookform/resolvers/zod';
import { useActionState, useCallback, useEffect, useMemo, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { getDescendantIdSet } from '@supertool/entities/src/category/model/category-hierarchy';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import type { CategoryFormValues } from '../../../constants/category-form-schema';

import { createCategory } from '../../../../../../actions/create-category';
import { updateCategory } from '../../../../../../actions/update-category';
import { categoryFormSchema } from '../../../constants/category-form-schema';

interface UseCategoryFormParams {
  category: CategoryResponseDto | null;
  categoryList: CategoryResponseDto[];
}

const getDefaultValues = (category: CategoryResponseDto | null): CategoryFormValues =>
  category === null
    ? { name: '', type: TRANSACTION_TYPE.expense, parentId: '' }
    : { name: category.name, type: category.type, parentId: category.parentId ?? '' };

export const useCategoryForm = ({ category, categoryList }: UseCategoryFormParams) => {
  const router = useRouter();
  const isEditing = category !== null;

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
      isEditing ? updateCategory(category.id, values) : createCategory(values),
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
      router.push(ROUTES.categories);
      router.refresh();
    }
  }, [state.status, router]);

  return {
    register,
    handleSubmit,
    control,
    errors,
    isEditing,
    isPending,
    state,
    parentOptionList,
    handleFormSubmit,
  };
};
