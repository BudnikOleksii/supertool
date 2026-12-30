import type { FC } from 'react';
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Controller } from 'react-hook-form';

import { CURRENCY_OPTION_LIST } from '@supertool/config/src/api-limits/currency-option-list';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type {
  CategoryResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { CategoryPicker } from '@supertool/entities/src/category/ui/CategoryPicker';
import {
  TRANSACTION_TYPE,
  TRANSACTION_TYPE_LIST,
} from '@supertool/entities/src/transaction/model/transaction-type';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import { Input } from '@supertool/ui/src/input/Input';

import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';

import { FormRow } from './FormRow';
import styles from './PaymentFields.module.scss';

interface Props {
  register: UseFormRegister<RecurringTransactionFormValues>;
  control: Control<RecurringTransactionFormValues>;
  errors: FieldErrors<RecurringTransactionFormValues>;
  categoryList: CategoryResponseDto[];
  selectedType: TransactionType;
  onTypeChange: (type: TransactionType) => void;
}

export const PaymentFields: FC<Props> = ({
  register,
  control,
  errors,
  categoryList,
  selectedType,
  onTypeChange,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionForm);
  const amountId = useId();
  const noteId = useId();
  const amountErrorId = useId();
  const currencyErrorId = useId();
  const categoryErrorId = useId();

  return (
    <>
      <FormRow label={translate('typeLabel')} errorKey={errors.type?.message}>
        <div className={styles.segmented} role="group" aria-label={translate('typeLabel')}>
          {TRANSACTION_TYPE_LIST.map((type) => (
            <Button
              key={type}
              variant={selectedType === type ? 'primary' : 'outline'}
              aria-pressed={selectedType === type}
              className={styles.segment}
              onClick={() => {
                onTypeChange(type);
              }}
            >
              {translate(type === TRANSACTION_TYPE.income ? 'typeIncome' : 'typeExpense')}
            </Button>
          ))}
        </div>
      </FormRow>

      <FormRow
        label={translate('amountLabel')}
        htmlFor={amountId}
        errorKey={errors.amount?.message}
        errorId={amountErrorId}
      >
        <Input
          id={amountId}
          inputMode="decimal"
          placeholder={translate('amountPlaceholder')}
          error={Boolean(errors.amount)}
          aria-describedby={errors.amount && amountErrorId}
          {...register('amount')}
        />
      </FormRow>

      <FormRow
        label={translate('currencyLabel')}
        errorKey={errors.currency?.message}
        errorId={currencyErrorId}
      >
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
              errorId={errors.currency && currencyErrorId}
            />
          )}
        />
      </FormRow>

      <FormRow
        label={translate('categoryLabel')}
        errorKey={errors.categoryId?.message}
        errorId={categoryErrorId}
      >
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
              errorId={errors.categoryId && categoryErrorId}
            />
          )}
        />
      </FormRow>

      <FormRow label={translate('noteLabel')} htmlFor={noteId}>
        <Input id={noteId} placeholder={translate('notePlaceholder')} {...register('note')} />
      </FormRow>
    </>
  );
};
