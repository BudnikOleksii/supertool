import type { FC } from 'react';
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Controller } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { FieldDescription } from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { RecurringTransactionFormValues } from '../../model/recurring-transaction-form-schema';

import { RECURRENCE_INTERVAL_LIST } from '../../model/recurrence-interval';
import { FormRow } from './FormRow';

interface Props {
  register: UseFormRegister<RecurringTransactionFormValues>;
  control: Control<RecurringTransactionFormValues>;
  errors: FieldErrors<RecurringTransactionFormValues>;
  onEndDateKeyUp: () => Promise<void>;
}

export const ScheduleFields: FC<Props> = ({ register, control, errors, onEndDateKeyUp }) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionForm);
  const startDateId = useId();
  const startDateHintId = useId();
  const stepId = useId();
  const endDateId = useId();

  return (
    <>
      <FormRow
        label={translate('startDateLabel')}
        htmlFor={startDateId}
        errorKey={errors.startDate?.message}
      >
        <Input
          id={startDateId}
          type="date"
          aria-describedby={startDateHintId}
          error={Boolean(errors.startDate)}
          {...register('startDate', { deps: ['endDate'] })}
        />
        <FieldDescription id={startDateHintId}>{translate('startDateHint')}</FieldDescription>
      </FormRow>

      <FormRow label={translate('intervalLabel')}>
        <Controller
          name="interval"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
              }}
              optionList={RECURRENCE_INTERVAL_LIST.map((interval) => ({
                value: interval,
                label: translate(`interval.${interval}`),
              }))}
              ariaLabel={translate('intervalLabel')}
            />
          )}
        />
      </FormRow>

      <FormRow label={translate('stepLabel')} htmlFor={stepId} errorKey={errors.step?.message}>
        <Input id={stepId} inputMode="numeric" error={Boolean(errors.step)} {...register('step')} />
      </FormRow>

      <FormRow
        label={translate('endDateLabel')}
        htmlFor={endDateId}
        errorKey={errors.endDate?.message}
      >
        <Input
          id={endDateId}
          type="date"
          error={Boolean(errors.endDate)}
          onKeyUp={onEndDateKeyUp}
          {...register('endDate')}
        />
      </FormRow>
    </>
  );
};
