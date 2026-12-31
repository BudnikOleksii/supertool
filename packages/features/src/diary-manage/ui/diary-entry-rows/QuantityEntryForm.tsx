import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
} from '@supertool/config/src/api-limits/food-diary';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

import type { QuantityFormValues } from '../../model/quantity-form-schema';
import type { EntryFormProps } from './entry-form-props';

import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from '../../model/quantity-form-schema';
import { EntryField } from '../entry-field/EntryField';
import { EntryFormFrame } from './EntryFormFrame';

const BOUNDS_BY_MEASURE: Record<DishMeasure, Record<string, number>> = {
  portion: { max: DIARY_MAX_PORTIONS },
  hundredGrams: { min: DIARY_MIN_GRAMS, max: DIARY_MAX_GRAMS },
};

interface Props extends EntryFormProps {
  measure: DishMeasure;
  quantity: number | null;
}

export const QuantityEntryForm: FC<Props> = ({
  measure,
  quantity,
  inputRef,
  onSave,
  ...frameProps
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.diaryManage}.errors`);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<QuantityFormValues>({
    resolver: zodResolver(QUANTITY_FORM_SCHEMA_BY_MEASURE[measure]),
    defaultValues: { quantity: String(quantity ?? '') },
  });
  const { ref: registerQuantity, ...quantityField } = register('quantity');

  return (
    <EntryFormFrame
      {...frameProps}
      onSubmit={handleSubmit((values) => {
        onSave({ measure, values });
      })}
    >
      <EntryField
        label={translate(`quantityLabel.${measure}`)}
        inputMode="decimal"
        errorMessage={
          errors.quantity?.message &&
          translateError(`${errors.quantity.message}.${measure}`, BOUNDS_BY_MEASURE[measure])
        }
        {...quantityField}
        ref={(element) => {
          registerQuantity(element);
          inputRef.current = element;
        }}
      />
    </EntryFormFrame>
  );
};
