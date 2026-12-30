'use client';

import type { FC, FormEventHandler } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { FieldDescription, FieldGroup, FieldSet } from '@supertool/ui/src/field/Field';

import type { RecurringTransactionFormTarget } from './recurring-transaction-form/use-recurring-transaction-form';

import { PaymentFields } from './recurring-transaction-form/PaymentFields';
import { ScheduleFields } from './recurring-transaction-form/ScheduleFields';
import { useRecurringTransactionForm } from './recurring-transaction-form/use-recurring-transaction-form';
import styles from './RecurringTransactionForm.module.scss';

type Props = RecurringTransactionFormTarget & {
  categoryList: CategoryResponseDto[];
  listQuery: Record<string, string>;
};

export const RecurringTransactionForm: FC<Props> = ({ categoryList, listQuery, ...target }) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionForm);
  const translateError = useTranslations(`${I18N_NAMESPACE.recurringTransactionForm}.errors`);
  const {
    register,
    control,
    errors,
    selectedType,
    isPending,
    visibleState,
    dismissMessage,
    submitForm,
    handleTypeChange,
    handleEndDateKeyUp,
  } = useRecurringTransactionForm({ categoryList, target });
  const isEditing = 'recurringTransaction' in target;

  const handleSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    dismissMessage();

    await submitForm(event);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      <FieldSet>
        <FieldGroup>
          <PaymentFields
            register={register}
            control={control}
            errors={errors}
            categoryList={categoryList}
            selectedType={selectedType}
            onTypeChange={handleTypeChange}
          />
          <ScheduleFields
            register={register}
            control={control}
            errors={errors}
            onEndDateKeyUp={handleEndDateKeyUp}
          />
        </FieldGroup>
      </FieldSet>

      {isEditing && <FieldDescription>{translate('editHint')}</FieldDescription>}

      {visibleState.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={visibleState.code} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        <Button
          component={Link}
          href={{ pathname: ROUTES.transactionsRecurring, query: listQuery }}
          variant="outline"
        >
          {translate('cancel')}
        </Button>
        <Button type="submit" disabled={isPending}>
          {isEditing ? translate('save') : translate('submit')}
        </Button>
      </div>
    </form>
  );
};
