'use client';

import type { FC } from 'react';
import type { Control, UseFormRegister } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';
import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

const CALORIES_ERROR_ID = 'dish-calories-error';

interface Props {
  register: UseFormRegister<DishFormValues>;
  control: Control<DishFormValues>;
  errorKey: string | undefined;
}

export const CaloriesFields: FC<Props> = ({ register, control, errorKey }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.dishesManage}.errors`);

  return (
    <>
      <Field>
        <FieldLabel>
          <FieldTitle>{translate('measureLabel')}</FieldTitle>
        </FieldLabel>
        <FieldContent>
          <Controller
            name="measure"
            control={control}
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={(measure) => {
                  field.onChange(measure);
                }}
                aria-label={translate('measureLabel')}
              >
                {DISH_MEASURE_LIST.map((measure) => (
                  <RadioGroupItem key={measure} value={measure}>
                    {translate(`measure.${measure}`)}
                  </RadioGroupItem>
                ))}
              </RadioGroup>
            )}
          />
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel htmlFor="dish-calories">
          <FieldTitle>{translate('caloriesLabel')}</FieldTitle>
        </FieldLabel>
        <FieldContent>
          <Input
            id="dish-calories"
            inputMode="numeric"
            autoComplete="off"
            placeholder={translate('caloriesPlaceholder')}
            error={Boolean(errorKey)}
            aria-invalid={Boolean(errorKey)}
            aria-describedby={errorKey ? CALORIES_ERROR_ID : undefined}
            {...register('calories')}
          />
        </FieldContent>
        {errorKey && (
          <FieldError
            id={CALORIES_ERROR_ID}
            errors={[
              {
                message: translateError(errorKey, {
                  min: DISH_MIN_CALORIES,
                  max: DISH_MAX_CALORIES,
                }),
              },
            ]}
          />
        )}
      </Field>
    </>
  );
};
