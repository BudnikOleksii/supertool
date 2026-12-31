import type { FC, RefObject } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';

import { useTranslations } from 'next-intl';

import {
  DIARY_FOOD_MAX_CALORIES,
  DIARY_FOOD_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

import type { FoodFormValues } from '../../model/food-form-schema';

import { EntryField } from './EntryField';

interface Props {
  register: UseFormRegister<FoodFormValues>;
  errors: FieldErrors<FoodFormValues>;
  caloriesRef?: RefObject<HTMLInputElement | null>;
}

export const FoodFields: FC<Props> = ({ register, errors, caloriesRef }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);
  const { ref: registerCalories, ...caloriesField } = register('calories');

  return (
    <>
      <EntryField
        label={translate('caloriesLabel')}
        placeholder={translate('caloriesPlaceholder')}
        inputMode="numeric"
        errorMessage={
          errors.calories?.message &&
          translateError(errors.calories.message, {
            min: DIARY_FOOD_MIN_CALORIES,
            max: DIARY_FOOD_MAX_CALORIES,
          })
        }
        {...caloriesField}
        ref={(element) => {
          registerCalories(element);
          if (caloriesRef) {
            caloriesRef.current = element;
          }
        }}
      />
      <EntryField
        label={translate('nameLabel')}
        placeholder={translate('namePlaceholder')}
        errorMessage={
          errors.name?.message &&
          translateError(errors.name.message, { maxLength: NAME_MAX_LENGTH })
        }
        {...register('name')}
      />
    </>
  );
};
