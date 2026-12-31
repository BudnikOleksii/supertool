'use client';

import type { FC, RefObject } from 'react';

import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';
import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

import { useDishForm } from './dish-form/use-dish-form';
import styles from './DishForm.module.scss';

const NAME_ERROR_ID = 'dish-name-error';
const CALORIES_ERROR_ID = 'dish-calories-error';

interface Props {
  dish: DishResponseDto | null;
  isPending: boolean;
  errorCode: string | null;
  nameRef?: RefObject<HTMLInputElement | null>;
  onSave: (values: DishFormValues) => void;
  onCancel: () => void;
}

export const DishForm: FC<Props> = ({ dish, isPending, errorCode, nameRef, onSave, onCancel }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.form`);
  const translateError = useTranslations(`${I18N_NAMESPACE.dishesManage}.errors`);
  const { register, handleSubmit, control, errors } = useDishForm(dish);
  const submitRef = useFocusAfterPending(isPending);
  const { ref: registerName, ...nameField } = register('name');

  return (
    <form onSubmit={handleSubmit(onSave)} className={styles.form} noValidate>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="dish-name">
            <FieldTitle>{translate('nameLabel')}</FieldTitle>
          </FieldLabel>
          <FieldContent>
            <Input
              id="dish-name"
              autoComplete="off"
              placeholder={translate('namePlaceholder')}
              error={Boolean(errors.name)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? NAME_ERROR_ID : undefined}
              {...nameField}
              ref={(element) => {
                registerName(element);
                if (nameRef) {
                  nameRef.current = element;
                }
              }}
            />
          </FieldContent>
          {errors.name?.message && (
            <FieldError
              id={NAME_ERROR_ID}
              errors={[
                { message: translateError(errors.name.message, { maxLength: NAME_MAX_LENGTH }) },
              ]}
            />
          )}
        </Field>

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
              error={Boolean(errors.calories)}
              aria-invalid={Boolean(errors.calories)}
              aria-describedby={errors.calories ? CALORIES_ERROR_ID : undefined}
              {...register('calories')}
            />
          </FieldContent>
          {errors.calories?.message && (
            <FieldError
              id={CALORIES_ERROR_ID}
              errors={[
                {
                  message: translateError(errors.calories.message, {
                    min: DISH_MIN_CALORIES,
                    max: DISH_MAX_CALORIES,
                  }),
                },
              ]}
            />
          )}
        </Field>
      </FieldGroup>

      {errorCode !== null && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={errorCode} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        <Button variant="outline" disabled={isPending} onClick={onCancel}>
          {translate('cancel')}
        </Button>
        <Button ref={submitRef} type="submit" disabled={isPending}>
          {translate('submit')}
        </Button>
      </div>
    </form>
  );
};
