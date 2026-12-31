'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@supertool/ui/src/alert-dialog/AlertDialog';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import { Field, FieldContent, FieldLabel, FieldTitle } from '@supertool/ui/src/field/Field';

import type { DeleteCategoryAction } from '../../api/create-delete-category-action';

import styles from './DeleteCategoryDialog.module.scss';
import { useDeleteCategory } from './use-delete-category';

interface Props {
  category: CategoryResponseDto | null;
  categoryList: CategoryResponseDto[];
  deleteAction: DeleteCategoryAction;
  onClose: () => void;
}

export const DeleteCategoryDialog: FC<Props> = ({
  category,
  categoryList,
  deleteAction,
  onClose,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.categoriesManage);
  const translateError = useTranslations(`${I18N_NAMESPACE.categoriesManage}.delete.errors`);
  const {
    categoryName,
    mode,
    hasChildren,
    transactionTargetId,
    childrenTargetId,
    transactionTargetOptionList,
    childrenTargetOptionList,
    errorCode,
    isPending,
    handleTransactionTargetChange,
    handleChildrenTargetChange,
    handleConfirm,
  } = useDeleteCategory({
    category,
    categoryList,
    deleteAction,
    topLevelLabel: translate('delete.reassignChildrenTopLevel'),
    onClose,
  });

  const confirmRef = useFocusAfterPending(isPending);
  const isReassign = mode === 'reassign';

  return (
    <AlertDialog
      open={category !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose();
        }
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translate('delete.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {isReassign
              ? translate('delete.reassignDescription', { name: categoryName })
              : translate('delete.description', { name: categoryName })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isReassign && (
          <div className={styles.fieldList}>
            <Field>
              <FieldLabel>
                <FieldTitle>{translate('delete.reassignTransactionsLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Combobox
                  optionList={transactionTargetOptionList}
                  value={transactionTargetId}
                  onValueChange={handleTransactionTargetChange}
                  placeholder={translate('delete.reassignTransactionsPlaceholder')}
                  searchLabel={translate('form.parentSearchLabel')}
                  unknownValueLabel={translate('form.unknownCategoryLabel')}
                  emptyMessage={translate('form.parentEmptyMessage')}
                />
              </FieldContent>
            </Field>

            {hasChildren && (
              <Field>
                <FieldLabel>
                  <FieldTitle>{translate('delete.reassignChildrenLabel')}</FieldTitle>
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    optionList={childrenTargetOptionList}
                    value={childrenTargetId}
                    onValueChange={handleChildrenTargetChange}
                    placeholder={translate('delete.reassignTransactionsPlaceholder')}
                    searchLabel={translate('form.parentSearchLabel')}
                    unknownValueLabel={translate('form.unknownCategoryLabel')}
                    emptyMessage={translate('form.parentEmptyMessage')}
                  />
                </FieldContent>
              </Field>
            )}
          </div>
        )}

        {errorCode !== null && (
          <Alert variant="destructive">
            <AlertDescription>
              <ActionErrorMessage code={errorCode} translateError={translateError} />
            </AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="outline" disabled={isPending}>
              {translate('delete.cancel')}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction
            ref={confirmRef}
            onClick={(event) => {
              event.preventDefault();
              handleConfirm();
            }}
          >
            <Button variant="destructive" disabled={isPending}>
              {translate('delete.confirm')}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
