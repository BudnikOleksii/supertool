import { useCallback, useMemo, useState, useTransition } from 'react';

import type {
  CategoryResponseDto,
  DeleteCategoryDto,
} from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { requestAction } from '@supertool/lib/src/i18n-navigation/request-action';
import type { ComboboxOption } from '@supertool/ui/src/combobox/Combobox';

import type { DeleteCategoryAction } from '../../api/create-delete-category-action';
import type { DeleteCategoryState } from '../../model/delete-category-state';

import { getChildrenTargetList } from '../../model/category-parents';

export const TOP_LEVEL_VALUE = '__top_level__';

const TARGET_REJECTED_CODE = 'reassignTargetRejected';

type DeleteMode = 'confirm' | 'reassign';

interface UseDeleteCategoryParams {
  category: CategoryResponseDto | null;
  categoryList: CategoryResponseDto[];
  deleteAction: DeleteCategoryAction;
  topLevelLabel: string;
  onClose: () => void;
}

interface TargetOptionLists {
  transactionTargetOptionList: ComboboxOption[];
  childrenTargetOptionList: ComboboxOption[];
}

const toOption = (category: CategoryResponseDto): ComboboxOption => ({
  value: category.id,
  label: category.name,
});

const buildTransactionTargetOptionList = (
  category: CategoryResponseDto,
  categoryList: CategoryResponseDto[],
): ComboboxOption[] =>
  categoryList
    .filter((candidate) => candidate.type === category.type && candidate.id !== category.id)
    .map(toOption);

const buildChildrenTargetOptionList = (
  category: CategoryResponseDto,
  categoryList: CategoryResponseDto[],
  topLevelLabel: string,
): ComboboxOption[] => [
  { value: TOP_LEVEL_VALUE, label: topLevelLabel },
  ...getChildrenTargetList(category, categoryList).map(toOption),
];

const buildTargetOptionLists = (
  category: CategoryResponseDto | null,
  categoryList: CategoryResponseDto[],
  topLevelLabel: string,
): TargetOptionLists => {
  if (category === null) {
    return { transactionTargetOptionList: [], childrenTargetOptionList: [] };
  }

  return {
    transactionTargetOptionList: buildTransactionTargetOptionList(category, categoryList),
    childrenTargetOptionList: buildChildrenTargetOptionList(category, categoryList, topLevelLabel),
  };
};

interface MissingTargetParams {
  hasChildren: boolean;
  transactionTargetId: string;
  childrenTargetId: string;
}

const getMissingTargetError = ({
  hasChildren,
  transactionTargetId,
  childrenTargetId,
}: MissingTargetParams): string | null => {
  if (hasChildren && childrenTargetId === '') {
    return 'reassignChildrenRequired';
  }

  if (!hasChildren && transactionTargetId === '') {
    return 'reassignTransactionsRequired';
  }

  return null;
};

const buildReassignment = (
  transactionTargetId: string,
  hasChildren: boolean,
  childrenTargetId: string,
): DeleteCategoryDto => {
  const reassignment: DeleteCategoryDto = {};

  if (transactionTargetId !== '') {
    reassignment.reassignTransactionsToCategoryId = transactionTargetId;
  }

  if (hasChildren) {
    reassignment.reassignChildrenToParentId =
      childrenTargetId === TOP_LEVEL_VALUE ? null : childrenTargetId;
  }

  return reassignment;
};

interface DeletePayload {
  error?: string;
  body?: DeleteCategoryDto;
}

interface DeletePayloadParams extends MissingTargetParams {
  mode: DeleteMode;
}

const getDeletePayload = ({
  mode,
  hasChildren,
  transactionTargetId,
  childrenTargetId,
}: DeletePayloadParams): DeletePayload => {
  if (mode === 'confirm') {
    return { body: {} };
  }

  const missingTargetError = getMissingTargetError({
    hasChildren,
    transactionTargetId,
    childrenTargetId,
  });

  if (missingTargetError !== null) {
    return { error: missingTargetError };
  }

  return { body: buildReassignment(transactionTargetId, hasChildren, childrenTargetId) };
};

interface DialogState {
  openedCategory: CategoryResponseDto | null;
  hasChildren: boolean;
  mode: DeleteMode;
  transactionTargetId: string;
  childrenTargetId: string;
  errorCode: string | null;
}

const getFailureChanges = (result: DeleteCategoryState, mode: DeleteMode): Partial<DialogState> => {
  const failureCode = result.status === 'error' ? result.code : UNKNOWN_ERROR_CODE;

  if (failureCode !== ErrorCode.UnprocessableEntity) {
    return { errorCode: failureCode };
  }

  return {
    mode: 'reassign',
    errorCode: mode === 'reassign' ? TARGET_REJECTED_CODE : failureCode,
  };
};

const checkHasChildren = (
  category: CategoryResponseDto | null,
  categoryList: CategoryResponseDto[],
): boolean => categoryList.some((candidate) => candidate.parentId === category?.id);

const prepareDialogState = (
  category: CategoryResponseDto | null,
  categoryList: CategoryResponseDto[],
): DialogState => ({
  openedCategory: category,
  hasChildren: checkHasChildren(category, categoryList),
  mode: 'confirm',
  transactionTargetId: '',
  childrenTargetId: '',
  errorCode: null,
});

const useDialogState = (
  category: CategoryResponseDto | null,
  categoryList: CategoryResponseDto[],
) => {
  const categoryId = category?.id ?? null;
  const [followedCategoryId, setFollowedCategoryId] = useState(categoryId);
  const [dialogState, setDialogState] = useState(() => prepareDialogState(category, categoryList));

  if (followedCategoryId !== categoryId) {
    setFollowedCategoryId(categoryId);

    if (category !== null) {
      setDialogState(prepareDialogState(category, categoryList));
    }
  } else if (!dialogState.hasChildren && checkHasChildren(category, categoryList)) {
    setDialogState({ ...dialogState, hasChildren: true });
  }

  const updateDialogState = useCallback((changes: Partial<DialogState>) => {
    setDialogState((current) => ({ ...current, ...changes }));
  }, []);

  return { dialogState, updateDialogState };
};

export const useDeleteCategory = ({
  category,
  categoryList,
  deleteAction,
  topLevelLabel,
  onClose,
}: UseDeleteCategoryParams) => {
  const [isPending, startTransition] = useTransition();
  const { dialogState, updateDialogState } = useDialogState(category, categoryList);
  const { openedCategory, hasChildren, mode, transactionTargetId, childrenTargetId, errorCode } =
    dialogState;
  const shownCategory = category ?? openedCategory;

  const targetOptionLists = useMemo(
    () => buildTargetOptionLists(shownCategory, categoryList, topLevelLabel),
    [shownCategory, categoryList, topLevelLabel],
  );

  const handleTransactionTargetChange = useCallback(
    (targetId: string) => {
      updateDialogState({ transactionTargetId: targetId });
    },
    [updateDialogState],
  );

  const handleChildrenTargetChange = useCallback(
    (targetId: string) => {
      updateDialogState({ childrenTargetId: targetId });
    },
    [updateDialogState],
  );

  const runDelete = useCallback(
    (targetId: string, reassignment: DeleteCategoryDto) => {
      updateDialogState({ errorCode: null });
      startTransition(async () => {
        const result = await requestAction(async () =>
          deleteAction({ id: targetId, reassignment }),
        );

        if (result.status === 'success') {
          onClose();
          return;
        }

        updateDialogState(getFailureChanges(result, mode));
      });
    },
    [deleteAction, mode, onClose, updateDialogState],
  );

  const handleConfirm = useCallback(() => {
    if (category === null) {
      return;
    }

    if (mode === 'confirm' && hasChildren) {
      updateDialogState({ mode: 'reassign' });
      return;
    }

    const payload = getDeletePayload({ mode, hasChildren, transactionTargetId, childrenTargetId });

    if (payload.error !== undefined) {
      updateDialogState({ errorCode: payload.error });
      return;
    }

    runDelete(category.id, payload.body ?? {});
  }, [
    category,
    mode,
    hasChildren,
    transactionTargetId,
    childrenTargetId,
    runDelete,
    updateDialogState,
  ]);

  return {
    ...targetOptionLists,
    categoryName: shownCategory?.name ?? '',
    mode,
    hasChildren,
    transactionTargetId,
    childrenTargetId,
    errorCode,
    isPending,
    handleTransactionTargetChange,
    handleChildrenTargetChange,
    handleConfirm,
  };
};
