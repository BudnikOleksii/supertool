import type { FC, RefObject } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import {
  DAILY_LIMIT_MAX_CALORIES,
  DAILY_LIMIT_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

import type { DailyLimitFormValues } from '../../model/daily-limit-form-schema';

import { dailyLimitFormSchema } from '../../model/daily-limit-form-schema';
import { EntryField } from '../entry-field/EntryField';
import { EntryFormFrame } from '../entry-field/EntryFormFrame';

interface Props {
  dailyLimit: number | null;
  inputRef: RefObject<HTMLInputElement | null>;
  errorCode: string | null;
  isPending: boolean;
  onSave: (values: DailyLimitFormValues) => void;
  onCancel: () => void;
}

export const DailyLimitForm: FC<Props> = ({ dailyLimit, inputRef, onSave, ...frameProps }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DailyLimitFormValues>({
    resolver: zodResolver(dailyLimitFormSchema),
    defaultValues: { calories: String(dailyLimit ?? '') },
  });
  const { ref: registerCalories, ...caloriesField } = register('calories');

  return (
    <EntryFormFrame {...frameProps} onSubmit={handleSubmit(onSave)}>
      <EntryField
        label={translate('limit.label')}
        inputMode="numeric"
        errorMessage={
          errors.calories?.message &&
          translate(`errors.${errors.calories.message}`, {
            min: DAILY_LIMIT_MIN_CALORIES,
            max: DAILY_LIMIT_MAX_CALORIES,
          })
        }
        {...caloriesField}
        ref={(element) => {
          registerCalories(element);
          inputRef.current = element;
        }}
      />
    </EntryFormFrame>
  );
};
