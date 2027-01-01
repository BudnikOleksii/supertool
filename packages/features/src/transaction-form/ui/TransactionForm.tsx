'use client';

import type { FC, FormEventHandler, MouseEventHandler, SyntheticEvent } from 'react';

import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import { CURRENCY_OPTION_LIST } from '@supertool/config/src/api-limits/currency-option-list';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { CategoryPicker } from '@supertool/entities/src/category/ui/CategoryPicker';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';
import { Link, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';

import type { AfterSave } from '../api/create-create-transaction-action';
import type { TransactionFormTarget } from './transaction-form/send-form-request';
import type { FieldNameInScreenOrder } from './transaction-form/use-transaction-form';

import { SavedTransactionMessage } from './transaction-form/SavedTransactionMessage';
import { useTransactionForm } from './transaction-form/use-transaction-form';
import styles from './TransactionForm.module.scss';

const ERROR_ID_BY_FIELD: Record<FieldNameInScreenOrder, string> = {
  amount: 'transaction-amount-error',
  currency: 'transaction-currency-error',
  categoryId: 'transaction-category-error',
  date: 'transaction-date-error',
};

const handleActionMouseDown: MouseEventHandler = (event) => {
  event.preventDefault();
};

type Props = TransactionFormTarget & {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
  view: TransactionViewParams;
  listQuery: Record<string, string>;
};

export const TransactionForm: FC<Props> = ({
  categoryList,
  defaultCurrency,
  view,
  listQuery,
  ...target
}) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionForm);
  const translateError = useTranslations(`${I18N_NAMESPACE.transactionForm}.errors`);
  const router = useRouter();
  const {
    register,
    amountField,
    statusRef,
    handleSubmit,
    control,
    errors,
    isEditing,
    isPending,
    hasSaved,
    visibleState,
    selectedType,
    dismissMessage,
    checkIsLeaving,
    handleFormSubmit,
    handleDoneClick,
    handleInvalidSubmit,
  } = useTransactionForm({
    categoryList,
    defaultCurrency,
    view,
    listQuery,
    target,
    onDoneWithoutAnswer: (query) => {
      router.push({ pathname: ROUTES.transactions, query });
    },
  });

  const typeOptionList = TRANSACTION_TYPE_LIST.map((type) => ({
    value: type,
    label: translate(type === 'income' ? 'typeIncome' : 'typeExpense'),
  }));

  const getErrorId = (name: FieldNameInScreenOrder): string | undefined =>
    errors[name]?.message ? ERROR_ID_BY_FIELD[name] : undefined;

  const save = async (event: SyntheticEvent, afterSave: AfterSave): Promise<void> => {
    event.preventDefault();

    if (checkIsLeaving()) {
      return;
    }

    dismissMessage();

    await handleSubmit((values) => {
      handleFormSubmit({ values, afterSave });
    }, handleInvalidSubmit)(event);
  };

  const handleFormEvent: FormEventHandler<HTMLFormElement> = async (event) => {
    await save(event, 'openList');
  };

  const handleAddAnotherClick: MouseEventHandler = async (event) => {
    await save(event, 'stayInForm');
  };

  return (
    <form onSubmit={handleFormEvent} className={styles.form} noValidate>
      <div>
        {!isEditing && (
          <div ref={statusRef} role="status">
            {visibleState.status === 'saved' && (
              <SavedTransactionMessage transaction={visibleState.transaction} />
            )}
          </div>
        )}
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel>
                <FieldTitle>{translate('typeLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <div
                      className={styles.segmented}
                      role="group"
                      aria-label={translate('typeLabel')}
                    >
                      {typeOptionList.map((option) => (
                        <Button
                          key={option.value}
                          variant={field.value === option.value ? 'primary' : 'outline'}
                          aria-pressed={field.value === option.value}
                          className={styles.segment}
                          onClick={() => {
                            field.onChange(option.value);
                          }}
                        >
                          {option.label}
                        </Button>
                      ))}
                    </div>
                  )}
                />
              </FieldContent>
              {errors.type?.message && (
                <FieldError errors={[{ message: translateError(errors.type.message) }]} />
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="transaction-amount">
                <FieldTitle>{translate('amountLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Input
                  id="transaction-amount"
                  inputMode="decimal"
                  placeholder={translate('amountPlaceholder')}
                  error={Boolean(errors.amount)}
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={getErrorId('amount')}
                  {...amountField}
                />
              </FieldContent>
              {errors.amount?.message && (
                <FieldError
                  id={ERROR_ID_BY_FIELD.amount}
                  errors={[{ message: translateError(errors.amount.message) }]}
                />
              )}
            </Field>

            <Field>
              <FieldLabel>
                <FieldTitle>{translate('currencyLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Controller
                  name="currency"
                  control={control}
                  render={({ field }) => (
                    <Combobox
                      ref={field.ref}
                      fieldLabel={translate('currencyLabel')}
                      optionList={CURRENCY_OPTION_LIST}
                      value={field.value ?? ''}
                      onValueChange={(value) => {
                        field.onChange(value);
                      }}
                      placeholder={translate('currencyPlaceholder')}
                      searchLabel={translate('currencySearchLabel')}
                      emptyMessage={translate('currencyEmptyMessage')}
                      error={Boolean(errors.currency)}
                      errorId={getErrorId('currency')}
                    />
                  )}
                />
              </FieldContent>
              {errors.currency?.message && (
                <FieldError
                  id={ERROR_ID_BY_FIELD.currency}
                  errors={[{ message: translateError(errors.currency.message) }]}
                />
              )}
            </Field>

            <Field>
              <FieldLabel>
                <FieldTitle>{translate('categoryLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Controller
                  name="categoryId"
                  control={control}
                  render={({ field }) => (
                    <CategoryPicker
                      ref={field.ref}
                      isFormField
                      categoryList={categoryList}
                      transactionType={selectedType}
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                      }}
                      ariaLabel={translate('categoryLabel')}
                      error={Boolean(errors.categoryId)}
                      errorId={getErrorId('categoryId')}
                    />
                  )}
                />
              </FieldContent>
              {errors.categoryId?.message && (
                <FieldError
                  id={ERROR_ID_BY_FIELD.categoryId}
                  errors={[{ message: translateError(errors.categoryId.message) }]}
                />
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="transaction-date">
                <FieldTitle>{translate('dateLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Input
                  id="transaction-date"
                  type="date"
                  error={Boolean(errors.date)}
                  aria-invalid={Boolean(errors.date)}
                  aria-describedby={getErrorId('date')}
                  {...register('date')}
                />
              </FieldContent>
              {errors.date?.message && (
                <FieldError
                  id={ERROR_ID_BY_FIELD.date}
                  errors={[{ message: translateError(errors.date.message) }]}
                />
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="transaction-note">
                <FieldTitle>{translate('noteLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Input
                  id="transaction-note"
                  placeholder={translate('notePlaceholder')}
                  {...register('note')}
                />
              </FieldContent>
            </Field>
          </FieldGroup>
        </FieldSet>
      </div>

      {visibleState.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={visibleState.code} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        {hasSaved ? (
          <Button variant="outline" onMouseDown={handleActionMouseDown} onClick={handleDoneClick}>
            {translate('done')}
          </Button>
        ) : (
          <Button
            component={Link}
            href={{ pathname: ROUTES.transactions, query: listQuery }}
            variant="outline"
            onMouseDown={handleActionMouseDown}
          >
            {translate('cancel')}
          </Button>
        )}
        {!isEditing && (
          <Button
            disabled={isPending}
            onMouseDown={handleActionMouseDown}
            onClick={handleAddAnotherClick}
          >
            {translate('submitAndAddAnother')}
          </Button>
        )}
        <Button type="submit" disabled={isPending} onMouseDown={handleActionMouseDown}>
          {isEditing ? translate('save') : translate('submit')}
        </Button>
      </div>
    </form>
  );
};
