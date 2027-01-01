'use client';

import type { FC, RefObject } from 'react';

import { useTranslations } from 'next-intl';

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

import { CaloriesFields } from './dish-form/CaloriesFields';
import { RecipeCalories } from './dish-form/RecipeCalories';
import { useDishForm } from './dish-form/use-dish-form';
import styles from './DishForm.module.scss';

const NAME_ERROR_ID = 'dish-name-error';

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

        {dish?.areCaloriesFromRecipe ? (
          <RecipeCalories measure={dish.measure} calories={dish.calories} />
        ) : (
          <CaloriesFields
            register={register}
            control={control}
            errorKey={errors.calories?.message}
          />
        )}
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
